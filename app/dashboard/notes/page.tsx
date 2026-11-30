import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatDateTime } from "@/lib/format";
import { getNotesPage } from "@/lib/notes/data";
import {
  notesHref,
  pageRange,
  parseNotesQuery,
  type NotesQuery,
  type NotesSearchParams,
} from "@/lib/notes/query";
import type { NoteListItem, NotesResult } from "@/lib/notes/types";
import NoteList from "./NoteList";
import NotesSearch from "./NotesSearch";

export const metadata: Metadata = {
  title: "Notes",
  description: "Create, search, and manage your notes.",
};

type NotesPageProps = {
  searchParams: Promise<NotesSearchParams>;
};

export default function NotesPage({ searchParams }: NotesPageProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-heading">Notes</h1>
          <p className="mt-1 text-muted">
            Search, filter, and manage your notes. They are private to your
            account.
          </p>
        </div>

        <Link
          href="/dashboard/notes/new"
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-fg transition-colors hover:bg-primary-hover"
        >
          New note
        </Link>
      </div>

      <Suspense fallback={<NotesSkeleton />}>
        <NotesContent searchParams={searchParams} />
      </Suspense>

      <NotesExplainer />
    </div>
  );
}

async function NotesContent({ searchParams }: NotesPageProps) {
  // `searchParams` is a Promise and a request-time API. Reading it here, inside
  // the boundary, keeps the page's heading and the "New note" link in the
  // static shell.
  const query = parseNotesQuery(await searchParams);
  const result = await getNotesPage(query);

  const items: NoteListItem[] = result.notes.map((note) => ({
    ...note,
    updatedAtLabel: formatDateTime(note.updatedAt),
  }));

  const { from, to } = pageRange(result);
  const filtered = Boolean(query.q) || query.status !== "all";

  return (
    <div className="space-y-5">
      <NotesSearch q={query.q} status={query.status} />

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <p>
          {result.total === 0
            ? "No notes"
            : `Showing ${from}–${to} of ${result.total}`}
        </p>
        <p>
          Page {result.page} of {result.pageCount}
        </p>
      </div>

      {items.length === 0 ? (
        <EmptyState filtered={filtered} />
      ) : (
        <>
          <NoteList notes={items} />
          <NotesPagination query={query} result={result} />
        </>
      )}
    </div>
  );
}

function EmptyState({ filtered }: { filtered: boolean }) {
  return (
    <div className="rounded-xl border border-dashed border-border p-8 text-center">
      <p className="text-sm font-medium text-foreground">
        {filtered ? "No notes match this search." : "No notes yet."}
      </p>
      <p className="mt-1 text-sm text-muted">
        {filtered
          ? "Try a different search, or clear the filters."
          : "Create your first note. It stays private to your account."}
      </p>
      <div className="mt-4 flex flex-wrap justify-center gap-3 text-sm font-medium">
        {filtered ? (
          <Link
            href="/dashboard/notes"
            className="text-muted hover:text-foreground"
          >
            Clear filters
          </Link>
        ) : null}
        <Link
          href="/dashboard/notes/new"
          className="text-primary hover:underline"
        >
          New note
        </Link>
      </div>
    </div>
  );
}

function NotesPagination({
  query,
  result,
}: {
  query: NotesQuery;
  result: NotesResult;
}) {
  if (result.pageCount <= 1) return null;

  return (
    <nav
      aria-label="Notes pages"
      className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4"
    >
      {result.page > 1 ? (
        <Link
          href={notesHref({
            q: query.q,
            status: query.status,
            page: result.page - 1,
          })}
          rel="prev"
          className="rounded-md border border-border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:border-primary"
        >
          ← Previous
        </Link>
      ) : (
        <span className="rounded-md border border-border px-3 py-1.5 text-sm text-muted opacity-50">
          ← Previous
        </span>
      )}

      <span className="text-sm text-muted">
        Page {result.page} of {result.pageCount}
      </span>

      {result.page < result.pageCount ? (
        <Link
          href={notesHref({
            q: query.q,
            status: query.status,
            page: result.page + 1,
          })}
          rel="next"
          className="rounded-md border border-border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:border-primary"
        >
          Next →
        </Link>
      ) : (
        <span className="rounded-md border border-border px-3 py-1.5 text-sm text-muted opacity-50">
          Next →
        </span>
      )}
    </nav>
  );
}

function NotesSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="space-y-5">
      <span className="sr-only">Loading your notes…</span>

      <div className="h-10 w-full animate-pulse rounded bg-border" />

      <div className="flex gap-2">
        {[0, 1, 2].map((chip) => (
          <div key={chip} className="h-7 w-20 animate-pulse rounded-full bg-border" />
        ))}
      </div>

      {[0, 1, 2].map((card) => (
        <div
          key={card}
          className="animate-pulse rounded-xl border border-border bg-card p-4"
        >
          <div className="h-5 w-48 rounded bg-border" />
          <div className="mt-2 h-4 w-full rounded bg-border" />
          <div className="mt-2 h-4 w-3/4 rounded bg-border" />
        </div>
      ))}
    </div>
  );
}

/**
 * The repo's per-demo rule: what it shows, how to observe it, gotchas. Kept in
 * a <details> so it never gets in the way of the actual list.
 */
function NotesExplainer() {
  return (
    <details className="rounded-xl border border-border bg-card p-4 text-sm">
      <summary className="cursor-pointer font-medium text-foreground">
        What this page shows
      </summary>

      <div className="mt-3 space-y-3 text-muted">
        <p>
          <strong className="text-foreground">Observe</strong> — the URL is the
          state. Search, filter, and page survive a reload and can be copied into
          another tab. Creating or deleting a note refreshes the list in the same
          round trip.
        </p>
        <p>
          <strong className="text-foreground">Best practices</strong> — every
          query filters by <code>user_id</code>; the mutation actions re-check
          the session themselves; the list is cached per user under one tag and
          expired with <code>updateTag</code> after a write.
        </p>
        <p>
          <strong className="text-foreground">Gotchas</strong> — each distinct{" "}
          <code>q</code>/<code>status</code>/<code>page</code> combination is a
          cache entry. <code>cacheLife(&quot;minutes&quot;)</code> evicts them;
          a production app with heavy search would cache by user and filter in
          memory. Optimistic delete rolls back when the action reports a handled
          failure.
        </p>
      </div>
    </details>
  );
}
