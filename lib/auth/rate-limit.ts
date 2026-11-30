import "server-only";

import { headers } from "next/headers";

/**
 * In-memory fixed-window limiter. It is per server instance and resets on
 * restart; production needs Redis or the host's rate limiting. For this app it
 * is enough to make brute force and accidental loops visible.
 */

type Bucket = {
  count: number;
  resetAt: number;
};

type RateLimitResult =
  | { ok: true }
  | { ok: false; retryAfterMs: number };

const globalForLimits = globalThis as typeof globalThis & {
  __authRateLimits?: Map<string, Bucket>;
};

const store =
  globalForLimits.__authRateLimits ?? new Map<string, Bucket>();

globalForLimits.__authRateLimits = store;

function removeExpired(now: number): void {
  if (store.size < 5_000) return;

  for (const [key, bucket] of store) {
    if (bucket.resetAt <= now) store.delete(key);
  }
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  removeExpired(now);

  const bucket = store.get(key);

  if (!bucket || bucket.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true };
  }

  if (bucket.count >= limit) {
    return { ok: false, retryAfterMs: bucket.resetAt - now };
  }

  bucket.count += 1;
  return { ok: true };
}

export async function getClientIp(): Promise<string> {
  const headerStore = await headers();
  const forwarded = headerStore.get("x-forwarded-for");
  const firstForwarded = forwarded?.split(",")[0]?.trim();

  return (
    firstForwarded ||
    headerStore.get("x-real-ip")?.trim() ||
    // Local development has no proxy header. Every local request shares this
    // bucket, which is fine: the per-email bucket is the meaningful one here.
    "local"
  );
}

export function consumeLoginLimits(
  ip: string,
  email: string,
): RateLimitResult {
  const byIp = checkRateLimit(`login:ip:${ip}`, 5, 10 * 60_000);
  const byEmail = checkRateLimit(`login:email:${email}`, 20, 60 * 60_000);

  if (!byIp.ok) return byIp;
  if (!byEmail.ok) return byEmail;
  return { ok: true };
}

export function consumeRegisterLimit(ip: string): RateLimitResult {
  return checkRateLimit(`register:ip:${ip}`, 5, 10 * 60_000);
}

/**
 * Notes (and, in Phase 4, remote writes): a cheap cap on scripted loops and
 * accidental double submissions. The plan's security model says 10 writes per
 * minute per user.
 */
export function consumeWriteLimit(userId: string): RateLimitResult {
  return checkRateLimit(`write:user:${userId}`, 10, 60_000);
}

export function consumeReauthLimit(userId: string): RateLimitResult {
  return checkRateLimit(`reauth:user:${userId}`, 5, 60_000);
}

export function formatRetryAfter(ms: number): string {
  const seconds = Math.max(1, Math.ceil(ms / 1000));

  if (seconds < 60) {
    return `${seconds} second${seconds === 1 ? "" : "s"}`;
  }

  const minutes = Math.ceil(seconds / 60);
  return `${minutes} minute${minutes === 1 ? "" : "s"}`;
}
