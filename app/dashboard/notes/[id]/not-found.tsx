import Link from "next/link";

/**
 * The child boundary for /dashboard/notes/[id] and its edit page. A note that
 * is not yours and a note that does not exist render the same message on
 * purpose: a different response would confirm that someone else's row exists.
 */
export default function NoteNotFound() {
  return (
    <div className="rounded-xl border border-border bg-card p-8 text-center shadow-sm">
      <p className="text-sm font-medium uppercase tracking-[0.2em] text-muted">
        Not found
      </p>
      <h1 className="mt-2 text-2xl font-bold text-foreground">
        That note does not exist
      </h1>
      <p className="mt-2 text-sm text-muted">
        It may have been deleted, or it may belong to another account.
      </p>

      <div className="mt-6 flex flex-wrap justify-center gap-3 text-sm font-medium">
        <Link
          href="/dashboard/notes"
          className="rounded-md border border-border px-4 py-2 text-foreground transition-colors hover:border-primary"
        >
          Back to notes
        </Link>
        <Link
          href="/dashboard/notes/new"
          className="rounded-md bg-primary px-4 py-2 text-primary-fg transition-colors hover:bg-primary-hover"
        >
          New note
        </Link>
      </div>
    </div>
  );
}
