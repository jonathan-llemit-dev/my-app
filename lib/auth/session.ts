import "server-only";

import { createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { getDb } from "@/lib/db";
import {
  SESSION_COOKIE,
  createSessionToken,
  formatSessionCookie,
  verifySessionCookie,
} from "./token";

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export type BuiltSession = {
  token: string;
  sessionId: string;
  expiresAt: number;
};

export type SessionRow = {
  session_id: string;
  user_id: string;
  expires_at: number;
  name: string;
  email: string;
};

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Builds the token and the value stored in the database. The cookie carries
 * the token; the DB carries its SHA-256, so a DB dump does not hand over
 * usable sessions.
 */
export function buildSession(): BuiltSession {
  const token = createSessionToken();

  return {
    token,
    sessionId: hashSessionToken(token),
    expiresAt: Date.now() + SESSION_TTL_MS,
  };
}

export async function getUserAgent(): Promise<string | null> {
  const userAgent = (await headers()).get("user-agent");

  return userAgent ? userAgent.slice(0, 200) : null;
}

/** Synchronous insert, safe to call inside the registration transaction. */
export function insertSessionRow(input: {
  sessionId: string;
  userId: string;
  expiresAt: number;
  userAgent: string | null;
}): void {
  const now = Date.now();

  getDb()
    .prepare(
      `INSERT INTO sessions (id, user_id, created_at, expires_at, user_agent, last_seen_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.sessionId,
      input.userId,
      now,
      input.expiresAt,
      input.userAgent,
      now,
    );
}

function sessionCookieOptions() {
  const secure =
    process.env.NODE_ENV === "production" &&
    process.env.COOKIE_SECURE !== "false";

  return {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  };
}

export async function setSessionCookie(token: string): Promise<void> {
  (await cookies()).set(
    SESSION_COOKIE,
    formatSessionCookie(token),
    sessionCookieOptions(),
  );
}

export async function clearSessionCookie(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function createSession(userId: string): Promise<BuiltSession> {
  const session = buildSession();
  const userAgent = await getUserAgent();

  insertSessionRow({
    sessionId: session.sessionId,
    userId,
    expiresAt: session.expiresAt,
    userAgent,
  });

  await setSessionCookie(session.token);
  return session;
}

export async function getSessionTokenFromCookies(): Promise<string | null> {
  const raw = (await cookies()).get(SESSION_COOKIE)?.value;

  return verifySessionCookie(raw);
}

export async function getSessionByToken(
  token: string,
): Promise<SessionRow | null> {
  const row = getDb()
    .prepare(
      `SELECT s.id AS session_id, s.user_id, s.expires_at, u.name, u.email
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.id = ?`,
    )
    .get(hashSessionToken(token)) as SessionRow | undefined;

  if (!row) return null;
  if (row.expires_at <= Date.now()) return null;

  return row;
}

export async function deleteSessionByToken(token: string): Promise<void> {
  getDb()
    .prepare("DELETE FROM sessions WHERE id = ?")
    .run(hashSessionToken(token));
}

export async function deleteCurrentSession(): Promise<void> {
  const token = await getSessionTokenFromCookies();

  if (token) {
    await deleteSessionByToken(token);
  }

  await clearSessionCookie();
}

export async function cleanupExpiredSessions(): Promise<void> {
  getDb()
    .prepare("DELETE FROM sessions WHERE expires_at <= ?")
    .run(Date.now());
}

export async function touchSession(sessionId: string): Promise<void> {
  getDb()
    .prepare("UPDATE sessions SET last_seen_at = ? WHERE id = ?")
    .run(Date.now(), sessionId);
}

/**
 * A session as the settings page may see it. There is deliberately no id: the
 * id is `sha256(token)` and the page only needs to mark "this device".
 */
export type SessionSummary = {
  createdAt: number;
  lastSeenAt: number | null;
  userAgent: string | null;
  isCurrent: boolean;
};

export function listSessionsForUser(
  userId: string,
  currentSessionId: string,
): SessionSummary[] {
  const rows = getDb()
    .prepare(
      `SELECT created_at, last_seen_at, user_agent, (id = ?) AS is_current
       FROM sessions
       WHERE user_id = ? AND expires_at > ?
       ORDER BY is_current DESC, created_at DESC`,
    )
    .all(currentSessionId, userId, Date.now()) as Array<{
    created_at: number;
    last_seen_at: number | null;
    user_agent: string | null;
    is_current: number;
  }>;

  return rows.map((row) => ({
    createdAt: row.created_at,
    lastSeenAt: row.last_seen_at,
    userAgent: row.user_agent,
    isCurrent: row.is_current === 1,
  }));
}

export async function revokeOtherSessions(
  userId: string,
  currentSessionId: string,
): Promise<void> {
  getDb()
    .prepare("DELETE FROM sessions WHERE user_id = ? AND id <> ?")
    .run(userId, currentSessionId);
}
