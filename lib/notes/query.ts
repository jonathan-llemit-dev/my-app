import type { NoteStatusFilter, NotesResult } from "./types";

/**
 * URL state for the notes list. Keeping this in one place means the page, the
 * search form, and the pagination links cannot disagree about defaults.
 *
 * `pageSize` is fixed. `q` is capped because every distinct search term becomes
 * a cache key (see the note in `data.ts`).
 */
export const NOTES_PAGE_SIZE = 10;
export const NOTES_QUERY_MAX = 100;

export type NotesSearchParams = {
  q?: string | string[];
  status?: string | string[];
  page?: string | string[];
};

export type NotesQuery = {
  q: string;
  status: NoteStatusFilter;
  page: number;
  pageSize: number;
};

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

/**
 * `searchParams` values are `string | string[] | undefined` and fully user
 * controlled. Every value is clamped here, before it reaches SQL or a cache key.
 */
export function parseNotesQuery(params: NotesSearchParams): NotesQuery {
  const q = first(params.q).trim().slice(0, NOTES_QUERY_MAX);
  const status = first(params.status);
  const parsedPage = Number.parseInt(first(params.page), 10);

  return {
    q,
    status: status === "draft" || status === "published" ? status : "all",
    page: Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1,
    pageSize: NOTES_PAGE_SIZE,
  };
}

/**
 * Builds a shareable list URL. Defaults are omitted (`status=all`, `page=1`),
 * so the common case stays `/dashboard/notes`.
 */
export function notesHref(input: {
  q?: string;
  status?: NoteStatusFilter;
  page?: number;
}): string {
  const params = new URLSearchParams();

  if (input.q) params.set("q", input.q);
  if (input.status && input.status !== "all") {
    params.set("status", input.status);
  }
  if (input.page && input.page > 1) params.set("page", String(input.page));

  const query = params.toString();
  return query ? `/dashboard/notes?${query}` : "/dashboard/notes";
}

/** "Showing 11–20 of 34" without a second count query. */
export function pageRange(result: NotesResult): { from: number; to: number } {
  if (result.total === 0) return { from: 0, to: 0 };

  return {
    from: (result.page - 1) * result.pageSize + 1,
    to: Math.min(result.page * result.pageSize, result.total),
  };
}
