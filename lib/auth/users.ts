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

/**
 * Cosmetic change: no re-authentication. The check that matters is that the
 * `WHERE` clause uses the id from the session, never an id from the form.
 */
export function updateUserName(userId: string, name: string): void {
  const result = getDb()
    .prepare("UPDATE users SET name = ?, updated_at = ? WHERE id = ?")
    .run(name, Date.now(), userId);

  if (result.changes === 0) {
    throw new Error("User not found while updating the name.");
  }
}

export function updateUserEmail(userId: string, email: string): void {
  const result = getDb()
    .prepare("UPDATE users SET email = ?, updated_at = ? WHERE id = ?")
    .run(email, Date.now(), userId);

  if (result.changes === 0) {
    throw new Error("User not found while updating the email.");
  }
}

/**
 * Password change and revocation are one transaction: there must be no state
 * where the new password is saved but the old sessions still work.
 *
 * Hash the password *before* calling this. Everything between BEGIN and COMMIT
 * is synchronous on purpose — an `await` would let another request's writes
 * join this transaction on the shared connection.
 */
export function updatePasswordAndRevokeOtherSessions(input: {
  userId: string;
  passwordHash: string;
  currentSessionId: string;
}): void {
  const db = getDb();

  db.exec("BEGIN IMMEDIATE");
  try {
    const updated = db
      .prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?")
      .run(input.passwordHash, Date.now(), input.userId);

    if (updated.changes === 0) {
      throw new Error("User not found while updating the password.");
    }

    db.prepare("DELETE FROM sessions WHERE user_id = ? AND id <> ?").run(
      input.userId,
      input.currentSessionId,
    );

    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

/**
 * One statement. `sessions` and `notes` disappear through
 * `ON DELETE CASCADE`, which needs `PRAGMA foreign_keys = ON` on this
 * connection (`lib/db.ts` sets it on every connection).
 */
export function deleteUser(userId: string): void {
  const result = getDb().prepare("DELETE FROM users WHERE id = ?").run(userId);

  if (result.changes === 0) {
    throw new Error("User not found while deleting the account.");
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
