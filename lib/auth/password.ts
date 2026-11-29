import "server-only";

import {
  randomBytes,
  scrypt,
  timingSafeEqual,
  type ScryptOptions,
} from "node:crypto";

/**
 * Password hashing with scrypt.
 *
 * Parameters are stored in the hash string, so they can be raised later and
 * old hashes still verify:
 *
 *   scrypt$N$r$p$<salt-base64url>$<hash-base64url>
 *
 * N = 2^17 (131072), r = 8, p = 1 is OWASP's current 128 MB target. On a small
 * machine, lowering N to 65536 (64 MB) is a documented 2x-speed fallback; the
 * parameters in the existing hashes make that safe.
 */

const SCRYPT_N = 131_072;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;
const SALT_BYTES = 16;
const MAX_MEM = 256 * 1024 * 1024;
const MAX_N = 262_144;

function deriveKey(
  password: string,
  salt: Buffer,
  keyLength: number,
  options: { N: number; r: number; p: number },
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const scryptOptions: ScryptOptions = {
      N: options.N,
      r: options.r,
      p: options.p,
      maxmem: MAX_MEM,
    };

    scrypt(password, salt, keyLength, scryptOptions, (error, derivedKey) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(derivedKey);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const derivedKey = await deriveKey(password, salt, KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });

  return [
    "scrypt",
    SCRYPT_N,
    SCRYPT_R,
    SCRYPT_P,
    salt.toString("base64url"),
    derivedKey.toString("base64url"),
  ].join("$");
}

export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;

  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);

  if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p)) {
    return false;
  }

  if (N < 2 || N > MAX_N || r < 1 || r > 32 || p < 1 || p > 16) {
    return false;
  }

  let salt: Buffer;
  let expected: Buffer;

  try {
    salt = Buffer.from(parts[4], "base64url");
    expected = Buffer.from(parts[5], "base64url");
  } catch {
    return false;
  }

  if (salt.length < 8 || expected.length < 32 || expected.length > 128) {
    return false;
  }

  let derived: Buffer;

  try {
    derived = await deriveKey(password, salt, expected.length, { N, r, p });
  } catch {
    return false;
  }

  if (derived.length !== expected.length) return false;

  return timingSafeEqual(derived, expected);
}

/**
 * Runs the same scrypt cost as a real verify for an email that does not exist,
 * so login timing does not reveal whether an account exists.
 */
export async function dummyVerify(password: string): Promise<void> {
  await deriveKey(password, randomBytes(SALT_BYTES), KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
}
