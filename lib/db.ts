import "server-only";

import { mkdirSync } from "node:fs";
import { isAbsolute, dirname, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

/**
 * One lazy SQLite connection for the whole server process.
 *
 * Why lazy: `next build` imports modules while prerendering. Opening a file at
 * import time would create `.data/app.db` during the build and could make the
 * build depend on the local filesystem. Every query goes through `getDb()`,
 * which is always reached from a request-time path (a Server Action, a Route
 * Handler, or a component inside <Suspense>).
 *
 * Why the `globalThis` cache: Turbopack re-evaluates modules during HMR. A
 * module-level variable would leak a new connection on every edit; the global
 * survives those reloads.
 */

const CURRENT_SCHEMA_VERSION = 1;

const SCHEMA_V1 = `
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL COLLATE NOCASE UNIQUE,
  name          TEXT NOT NULL CHECK (length(name) BETWEEN 2 AND 80),
  password_hash TEXT NOT NULL,
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at   INTEGER NOT NULL,
  expires_at   INTEGER NOT NULL,
  user_agent   TEXT,
  last_seen_at INTEGER
);
CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions(user_id);
CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS notes (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  body       TEXT NOT NULL DEFAULT '' CHECK (length(body) <= 5000),
  status     TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS notes_user_updated_idx ON notes(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS notes_user_status_idx ON notes(user_id, status, updated_at DESC);
`;

type GlobalWithDb = typeof globalThis & {
  __nextTestDb?: DatabaseSync;
};

const globalForDb = globalThis as GlobalWithDb;

/** Absolute path (or `:memory:`) the next connection will open. */
export function resolveDbPath(): string {
  const raw = process.env.DATABASE_PATH?.trim();

  if (raw === ":memory:") {
    return raw;
  }

  if (raw) {
    // `DATABASE_PATH` is runtime configuration, not a build input: SQLite
    // creates the file on first use. Turbopack's output tracer cannot scope a
    // dynamic root, so without the comment it includes the whole project in
    // the server trace and prints "Dynamic filesystem access causes tracing of
    // the whole project". This is the documented opt-out for exactly that
    // warning; the path still resolves normally at runtime.
    return isAbsolute(raw)
      ? raw
      : resolve(/* turbopackIgnore: true */ process.cwd(), raw);
  }

  return join(process.cwd(), ".data", "app.db");
}

export function isMemoryDb(): boolean {
  return resolveDbPath() === ":memory:";
}

const JOURNAL_MODES = ["wal", "delete", "truncate", "persist"] as const;

export type JournalMode = (typeof JOURNAL_MODES)[number];

/**
 * SQLite's journal mode is a property of the database file, not of the app.
 *
 * - `wal` (the default) commits to `app.db-wal` and copies the changes into
 *   `app.db` at a checkpoint. Better concurrency, but a viewer that opens only
 *   `app.db` sees the last checkpoint, not the newest rows.
 * - `delete` keeps a single file that any SQLite viewer can read immediately.
 *   For a local, single-process learning app that is often the friendlier
 *   choice. `truncate` and `persist` are the other rollback modes.
 *
 * An unknown value falls back to `wal`; the value never reaches SQL unchecked.
 */
export function resolveJournalMode(): JournalMode {
  const raw = process.env.SQLITE_JOURNAL_MODE?.trim().toLowerCase();
  if (!raw) return "wal";

  return (JOURNAL_MODES as readonly string[]).includes(raw)
    ? (raw as JournalMode)
    : "wal";
}

function readUserVersion(db: DatabaseSync): number {
  const row = db.prepare("PRAGMA user_version").get() as
    | { user_version?: number }
    | undefined;

  return typeof row?.user_version === "number" ? row.user_version : 0;
}

function migrate(db: DatabaseSync): void {
  const version = readUserVersion(db);

  if (version > CURRENT_SCHEMA_VERSION) {
    throw new Error(
      `Database schema is newer (user_version=${version}) than this app ` +
        `(expected ${CURRENT_SCHEMA_VERSION}). Refusing to open it.`,
    );
  }

  if (version === CURRENT_SCHEMA_VERSION) {
    return;
  }

  // All statements below are synchronous. Do not `await` between BEGIN and
  // COMMIT: another request shares this connection and its writes would join
  // this transaction.
  db.exec("BEGIN IMMEDIATE");
  try {
    if (version < 1) {
      db.exec(SCHEMA_V1);
    }
    db.exec(`PRAGMA user_version = ${CURRENT_SCHEMA_VERSION}`);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function getDb(): DatabaseSync {
  const existing = globalForDb.__nextTestDb;
  if (existing) {
    return existing;
  }

  const dbPath = resolveDbPath();

  if (dbPath !== ":memory:") {
    mkdirSync(dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath, {
    enableForeignKeyConstraints: true,
    // Node 24's constructor timeout is the busy handler in milliseconds.
    // It is also set as a PRAGMA below for clarity and older-Node parity.
    timeout: 5_000,
  });

  try {
    // A viewer holding a read lock can make the journal-mode switch wait.
    // Keep that wait short so a locked file does not delay every request; the
    // normal busy timeout is restored right after.
    db.exec("PRAGMA busy_timeout = 500;");

    if (dbPath !== ":memory:") {
      const journalMode = resolveJournalMode();

      try {
        // Allowlisted by `resolveJournalMode()`, so this interpolation is safe.
        db.exec(`PRAGMA journal_mode = ${journalMode};`);
      } catch (error) {
        // The file is still usable in its current mode (WAL, usually), so keep
        // going; the next connection after the viewer closes can switch.
        console.warn(
          `[db] Could not switch journal mode to "${journalMode}". ` +
            "Close any open SQLite viewer and restart. Continuing in the current mode.",
          error,
        );
      }
    }

    db.exec("PRAGMA busy_timeout = 5000;");
    db.exec("PRAGMA foreign_keys = ON;");
    migrate(db);
  } catch (error) {
    db.close();
    throw error;
  }

  globalForDb.__nextTestDb = db;
  return db;
}

/** Test/teardown helper. Not used by the app. */
export function closeDb(): void {
  const db = globalForDb.__nextTestDb;
  if (!db) return;

  db.close();
  delete globalForDb.__nextTestDb;
}
