import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Session token format: `<token>.<signature>`.
 *
 * - `token` is 32 random bytes, base64url (43 characters).
 * - `signature` is HMAC-SHA256 over the token, base64url (43 characters).
 *
 * The signature is a cheap tamper check for `proxy.ts`, which runs before any
 * render and must not query the database. It is NOT the source of truth:
 * `lib/auth/session.ts` stores only `sha256(token)` and checks revocation and
 * expiry there. A forged signature is rejected here; a valid signature with a
 * deleted session row is rejected there.
 *
 * This module intentionally has no `server-only` import: `proxy.ts` imports it,
 * and the proxy layer is a server layer but not a React Server Component layer.
 */

export const SESSION_COOKIE = "session";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

function getSessionSecret(): Buffer {
  const secret = process.env.SESSION_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      "SESSION_SECRET is missing or shorter than 32 characters. " +
        "Generate one with: node -e \"console.log(require('node:crypto').randomBytes(32).toString('base64url'))\"",
    );
  }

  return Buffer.from(secret, "utf8");
}

export function createSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function signSessionToken(token: string): string {
  return createHmac("sha256", getSessionSecret())
    .update(token)
    .digest("base64url");
}

export function formatSessionCookie(token: string): string {
  return `${token}.${signSessionToken(token)}`;
}

/**
 * Returns the token when the cookie is well-formed and the signature matches,
 * otherwise null. It does not check expiry or revocation; the DAL does that.
 */
export function verifySessionCookie(
  value: string | undefined | null,
): string | null {
  if (!value) return null;

  const separator = value.lastIndexOf(".");
  if (separator <= 0 || separator === value.length - 1) return null;

  const token = value.slice(0, separator);
  const signature = value.slice(separator + 1);

  if (!TOKEN_PATTERN.test(token) || !TOKEN_PATTERN.test(signature)) {
    return null;
  }

  const expected = signSessionToken(token);
  const actualBuffer = Buffer.from(signature, "base64url");
  const expectedBuffer = Buffer.from(expected, "base64url");

  if (actualBuffer.length !== expectedBuffer.length) return null;

  return timingSafeEqual(actualBuffer, expectedBuffer) ? token : null;
}
