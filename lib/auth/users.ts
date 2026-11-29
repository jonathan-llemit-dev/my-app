import "server-only";

import { getDb } from "@/lib/db";

export type UserRecord = {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  created_at: number;
  updated_at: number;
};

export type CreateUserAndSessionInput = {
  userId: string;
  name: string;
  email: string;
  passwordHash: string;
  sessionId: string;
  expiresAt: number;
  userAgent: string | null;
};

export function findUserByEmail(email: string): UserRecord | null {
  const row = getDb()
    .prepare(
      `SELECT id, email, name, password_hash, created_at, updated_at
       FROM users
       WHERE email = ?`,
    )
    .get(email) as UserRecord | undefined;

  return row ?? null;
}

export function findUserById(id: string): UserRecord | null {
  const row = getDb()
    .prepare(
      `SELECT id, email, name, password_hash, created_at, updated_at
       FROM users
       WHERE id = ?`,
    )
    .get(id) as UserRecord | undefined;

  return row ?? null;
}

/**
 * Inserts the user and its first session in one transaction.
 *
 * All statements are synchronous by design. Do not add an `await` between
 * BEGIN and COMMIT: other requests share this connection and their writes would
 * join this transaction. Hashing and header reads happen before this call.
 */
export function createUserAndSession(input: CreateUserAndSessionInput): void {
  const db = getDb();
  const now = Date.now();

  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare(
      `INSERT INTO users (id, email, name, password_hash, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(input.userId, input.email, input.name, input.passwordHash, now, now);

    db.prepare(
      `INSERT INTO sessions (id, user_id, created_at, expires_at, user_agent, last_seen_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(input.sessionId, input.userId, now, input.expiresAt, input.userAgent, now);

    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

/** SQLITE_CONSTRAINT_UNIQUE is 2067 in SQLite's extended result codes. */
export function isUniqueEmailError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;

  const errcode = (error as Error & { errcode?: number }).errcode;

  return (
    errcode === 2067 ||
    /UNIQUE constraint failed: users\.email/i.test(error.message)
  );
}
