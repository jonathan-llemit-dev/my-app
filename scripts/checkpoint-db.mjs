// Merge the SQLite write-ahead log into the main database file.
//
// The app runs SQLite in WAL mode, so a new note is written to
// `.data/app.db-wal` first and only copied into `.data/app.db` at a
// checkpoint. Many VS Code SQLite viewers read only the main `.db` file, so
// they look stale (or empty) until a checkpoint happens. This script forces
// one without touching the data.
//
// Usage:
//   npm run db:checkpoint
//   npm run db:checkpoint -- "C:\path\to\app.db"
//
// Stop `npm run dev` first if the checkpoint reports "busy".

import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const dbPath = process.argv[2] ?? ".data/app.db";

if (!existsSync(dbPath)) {
  console.error(`No database at ${dbPath}. Start the app once to create it.`);
  process.exit(1);
}

const db = new DatabaseSync(dbPath);

try {
  db.exec("PRAGMA busy_timeout = 5000;");

  const mode = db.prepare("PRAGMA journal_mode").get()?.journal_mode;

  if (mode !== "wal") {
    console.log(`Database: ${dbPath}`);
    console.log(`Journal mode: ${mode}. There is no WAL file to checkpoint.`);
    console.log("New rows already live in the main file, so a viewer sees them.");
  } else {
    const before = db.prepare("SELECT COUNT(*) AS n FROM notes").get();
    const checkpoint = db.prepare("PRAGMA wal_checkpoint(TRUNCATE)").get();
    const after = db.prepare("SELECT COUNT(*) AS n FROM notes").get();

    console.log(`Database: ${dbPath}`);
    console.log(`Notes: ${before?.n ?? 0} before, ${after?.n ?? 0} after`);
    console.log(`Checkpoint: ${JSON.stringify(checkpoint)}`);

    if (checkpoint?.busy) {
      console.error(
        "The checkpoint was busy. Stop the dev server and run it again.",
      );
      process.exitCode = 1;
    } else {
      console.log(
        "Done. Reopen or refresh the database in your viewer; the main file now has the latest rows.",
      );
    }
  }
} catch (error) {
  console.error(
    "Could not checkpoint the database:",
    error instanceof Error ? error.message : error,
  );
  process.exitCode = 1;
} finally {
  db.close();
}
