import "server-only";

import { getDb } from "@/lib/db";
import type { NoteStatus } from "./types";

/**
 * Writes. Every statement carries `user_id` in its `WHERE` clause and returns
 * the number of changed rows; a zero means "not yours or not there", and the
 * caller turns that into a 404 or a handled message.
 *
 * All of this is synchronous `node:sqlite`. The actions call these helpers only
 * after validation, so nothing above them needs a transaction.
 */

export function insertNote(input: {
  id: string;
  userId: string;
  title: string;
  body: string;
  status: NoteStatus;
  now: number;
}): void {
  getDb()
    .prepare(
      `INSERT INTO notes (id, user_id, title, body, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.id,
      input.userId,
      input.title,
      input.body,
      input.status,
      input.now,
      input.now,
    );
}

export function updateNote(input: {
  id: string;
  userId: string;
  title: string;
  body: string;
  status: NoteStatus;
  now: number;
}): number {
  const result = getDb()
    .prepare(
      `UPDATE notes
       SET title = ?, body = ?, status = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`,
    )
    .run(
      input.title,
      input.body,
      input.status,
      input.now,
      input.id,
      input.userId,
    );

  return Number(result.changes);
}

export function deleteNote(input: {
  id: string;
  userId: string;
}): number {
  const result = getDb()
    .prepare("DELETE FROM notes WHERE id = ? AND user_id = ?")
    .run(input.id, input.userId);

  return Number(result.changes);
}

export function setNoteStatus(input: {
  id: string;
  userId: string;
  status: NoteStatus;
  now: number;
}): number {
  const result = getDb()
    .prepare(
      "UPDATE notes SET status = ?, updated_at = ? WHERE id = ? AND user_id = ?",
    )
    .run(input.status, input.now, input.id, input.userId);

  return Number(result.changes);
}
