import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { requireUser } from "@/lib/auth/dal";
import { getDb } from "@/lib/db";
import type { NotesQuery } from "./query";
import type { NoteDto, NotesResult } from "./types";

/**
 * One tag per user. Every note read is tagged with it, and every note mutation
 * expires it with `updateTag`, so the list, the counts, and the detail page all
 * see the write immediately.
 *
 * The id is safe in a tag: it is a stable identifier, not a secret. Never put an
 * email, token, or search term in a tag — tags are stored as plain text.
 */
export function notesTag(userId: string): string {
  return `notes:${userId}`;
}

type NoteRow = {
  id: string;
  title: string;
  body: string;
  status: string;
  created_at: number;
  updated_at: number;
};

function toNoteDto(row: NoteRow): NoteDto {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    status: row.status === "published" ? "published" : "draft",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * The exported function reads the session (a request-time API) *outside* the
 * cache scope, then passes the user id in. A `"use cache"` function may not call
 * `cookies()`, and the id must be part of the cache key so one user can never
 * read another user's cached page.
 */
export async function getNotesPage(query: NotesQuery): Promise<NotesResult> {
  const user = await requireUser();
  return getNotesPageForUser(user.id, query);
}

async function getNotesPageForUser(
  userId: string,
  query: NotesQuery,
): Promise<NotesResult> {
  "use cache";
  cacheLife("minutes");
  cacheTag(notesTag(userId));

  const db = getDb();
  const where: string[] = ["user_id = ?"];
  const params: Array<string | number> = [userId];

  if (query.q) {
    // Escape LIKE's wildcards, then add our own wrapping `%`. Without this a
    // search for "50%" would match every note.
    const escaped = query.q.replace(/[\\%_]/g, "\\$&");
    const pattern = `%${escaped}%`;

    where.push("(title LIKE ? ESCAPE '\\' OR body LIKE ? ESCAPE '\\')");
    params.push(pattern, pattern);
  }

  if (query.status !== "all") {
    where.push("status = ?");
    params.push(query.status);
  }

  const whereSql = where.join(" AND ");

  const totalRow = db
    .prepare(`SELECT COUNT(*) AS n FROM notes WHERE ${whereSql}`)
    .get(...params) as { n: number } | undefined;

  const total = totalRow?.n ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / query.pageSize));
  const page = Math.min(Math.max(1, query.page), pageCount);
  const offset = (page - 1) * query.pageSize;

  const rows = db
    .prepare(
      `SELECT id, title, body, status, created_at, updated_at
       FROM notes
       WHERE ${whereSql}
       ORDER BY updated_at DESC, id DESC
       LIMIT ? OFFSET ?`,
    )
    .all(...params, query.pageSize, offset) as NoteRow[];

  return {
    notes: rows.map(toNoteDto),
    total,
    page,
    pageSize: query.pageSize,
    pageCount,
  };
}

/**
 * Ownership is part of the query, not an `if` after it: another user's id
 * returns null, and the page turns that into a 404.
 */
export async function getNoteForCurrentUser(
  id: string,
): Promise<NoteDto | null> {
  const user = await requireUser();
  return getNoteForUser(user.id, id);
}

async function getNoteForUser(
  userId: string,
  id: string,
): Promise<NoteDto | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(notesTag(userId));

  const row = getDb()
    .prepare(
      `SELECT id, title, body, status, created_at, updated_at
       FROM notes
       WHERE id = ? AND user_id = ?`,
    )
    .get(id, userId) as NoteRow | undefined;

  return row ? toNoteDto(row) : null;
}
