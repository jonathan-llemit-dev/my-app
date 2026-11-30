/**
 * Plain note shapes shared by server code and Client Components. This module
 * has no `server-only` import and no database access on purpose: a Client
 * Component can import a type from here without pulling the DB into the
 * browser bundle.
 */

export type NoteStatus = "draft" | "published";

/** What the URL filter accepts: one status, or "all" (the default). */
export type NoteStatusFilter = NoteStatus | "all";

/** What leaves the data layer. Never a raw row, and never another user's row. */
export type NoteDto = {
  id: string;
  title: string;
  body: string;
  status: NoteStatus;
  createdAt: number;
  updatedAt: number;
};

/**
 * A list row. `updatedAtLabel` is formatted on the server so the optimistic
 * client list cannot produce a hydration mismatch from a different time zone.
 */
export type NoteListItem = NoteDto & {
  updatedAtLabel: string;
};

export type NotesResult = {
  notes: NoteDto[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

/** Result of a non-form action (delete, status toggle). Never throws for a
 * handled failure, so the optimistic UI can roll back and show a message. */
export type NoteActionResult =
  | { ok: true }
  | { ok: false; message: string };
