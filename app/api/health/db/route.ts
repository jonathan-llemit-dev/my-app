import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

/**
 * Temporary Phase 0 spike. Delete this route after the build checkpoint.
 *
 * It proves four things inside the real Next server bundle:
 *   1. `node:sqlite` imports and opens the database.
 *   2. Prepared statements bind parameters (the `?probe=` value is user input).
 *   3. A transaction rolls back cleanly.
 *   4. The migration created the expected tables.
 *
 * Reading `request.url` also keeps this handler request-time; a GET handler
 * with no request read can be prerendered at build, which would run the DB
 * during `next build`.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const probe = (url.searchParams.get("probe") ?? "health").slice(0, 64);

  try {
    const db = getDb();

    db.exec("CREATE TEMP TABLE IF NOT EXISTS health_probe (value TEXT NOT NULL)");
    db.exec("DELETE FROM health_probe");

    const insertProbe = db.prepare(
      "INSERT INTO health_probe (value) VALUES (?)",
    );
    const countProbe = () => {
      const row = db
        .prepare("SELECT COUNT(*) AS n FROM health_probe")
        .get() as { n: number } | undefined;
      return row?.n ?? 0;
    };

    // 1. Rolled-back write: must leave zero rows.
    db.exec("BEGIN IMMEDIATE");
    try {
      insertProbe.run(`${probe}:rolled-back`);
      db.exec("ROLLBACK");
    } catch (error) {
      try {
        db.exec("ROLLBACK");
      } catch {
        // The transaction may already be gone; the original error is what matters.
      }
      throw error;
    }

    const rowsAfterRollback = countProbe();

    // 2. Committed write: must leave exactly one row.
    insertProbe.run(probe);
    const committed = db
      .prepare("SELECT value FROM health_probe LIMIT 1")
      .get() as { value: string } | undefined;
    const rowsAfterCommit = countProbe();

    const sqlite = db
      .prepare("SELECT sqlite_version() AS version")
      .get() as { version: string } | undefined;
    const userVersion = db
      .prepare("PRAGMA user_version")
      .get() as { user_version: number } | undefined;
    const counts = db
      .prepare(
        `SELECT
           (SELECT COUNT(*) FROM users)    AS users,
           (SELECT COUNT(*) FROM sessions) AS sessions,
           (SELECT COUNT(*) FROM notes)    AS notes`,
      )
      .get() as { users: number; sessions: number; notes: number } | undefined;

    db.exec("DELETE FROM health_probe");

    return NextResponse.json(
      {
        ok: true,
        driver: "node:sqlite",
        sqliteVersion: sqlite?.version,
        schemaVersion: userVersion?.user_version,
        probe,
        rollback: { rowsAfterRollback },
        commit: { rowsAfterCommit, value: committed?.value },
        counts: counts ?? { users: 0, sessions: 0, notes: 0 },
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    console.error("[health/db] failed", error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Unknown database error",
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
