import "server-only";

import { cache } from "react";
import { io } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { getSessionByToken, getSessionTokenFromCookies } from "./session";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
};

export type CurrentSession = {
  user: CurrentUser;
  sessionId: string;
};

/**
 * The one place that turns the cookie into a user. `react.cache` deduplicates
 * the call within one render pass; it does not cache across requests and does
 * not deduplicate inside a Server Action (React says so explicitly), which is
 * fine: an action should do its own check.
 */
export const getCurrentSession = cache(
  async (): Promise<CurrentSession | null> => {
    /**
     * A session read is time-dependent: the row is valid only while
     * `expires_at` is in the future, and `getSessionByToken` compares it with
     * `Date.now()`.
     *
     * With Partial Prefetching, `cookies()` can resolve during a *runtime
     * prefetch*. The synchronous `Date.now()` and the synchronous SQLite read
     * after it would then be captured into prefetched output, which Next
     * rejects as an unstable value. `io()` suspends every prerender here, so
     * this check runs only for a real request — it is the documented fix for
     * "synchronous IO after request data" (see `io.md`).
     */
    await io();

    const token = await getSessionTokenFromCookies();
    if (!token) return null;

    const row = await getSessionByToken(token);
    if (!row) return null;

    return {
      sessionId: row.session_id,
      user: {
        id: row.user_id,
        name: row.name,
        email: row.email,
      },
    };
  },
);

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await getCurrentSession();
  return session?.user ?? null;
});

/**
 * For the navbar: a database hiccup should not blank a public page. It logs
 * the error and treats the visitor as signed out.
 */
export async function getOptionalUser(): Promise<CurrentUser | null> {
  try {
    return await getCurrentUser();
  } catch (error) {
    // `io()` suspends by rejecting with a Next-internal error once the
    // prerender ends, and dynamic-usage errors travel the same way. Rethrowing
    // them keeps React's control flow intact; only real application errors
    // (a DB failure) are turned into "signed out".
    unstable_rethrow(error);
    console.error("[auth] optional user lookup failed", error);
    return null;
  }
}

/** For Route Handlers: nullable, never redirects. */
export async function getSessionUser(): Promise<CurrentUser | null> {
  return getCurrentUser();
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireSession(): Promise<CurrentSession> {
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  return session;
}
