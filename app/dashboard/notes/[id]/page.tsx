import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { formatDateTime } from "@/lib/format";
import { getNoteForCurrentUser } from "@/lib/notes/data";

export const metadata: Metadata = {
  title: "Note",
  description: "Read a note.",
};

type NotePageProps = {
  params: Promise<{ id: string }>;
};

export default function NotePage({ params }: NotePageProps) {
  return (
    <Suspense fallback={<NoteSkeleton />}>
      <NoteContent params={params} />
    </Suspense>
  );
}

async function NoteContent({ params }: NotePageProps) {
  // `params` is a Promise, like every dynamic API in Next 16.
  const { id } = await params;
  const note = await getNoteForCurrentUser(id);

  // Ownership is in the query, so "not yours" and "not there" both land here.
  // A 404 confirms nothing about whether another user's note exists.
  if (!note) notFound();

  return (
    <article className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard/notes"
          className="text-sm font-medium text-muted hover:text-foreground"
        >
          ← Notes
        </Link>

        <Link
          href={`/dashboard/notes/${note.id}/edit`}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-fg transition-colors hover:bg-primary-hover"
        >
          Edit note
        </Link>
      </div>

      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold text-foreground">{note.title}</h1>
          <span
            className={
              note.status === "published"
                ? "rounded-full bg-success/10 px-2.5 py-1 text-xs font-medium text-success"
                : "rounded-full bg-border px-2.5 py-1 text-xs font-medium text-muted"
            }
          >
            {note.status === "published" ? "Published" : "Draft"}
          </span>
        </div>

        <p className="text-sm text-muted">
          Created {formatDateTime(note.createdAt)} · updated{" "}
          {formatDateTime(note.updatedAt)}
        </p>
      </header>

      <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
        {note.body ? (
          <div className="whitespace-pre-wrap break-words text-sm leading-6 text-foreground">
            {note.body}
          </div>
        ) : (
          <p className="text-sm text-muted">This note has no content yet.</p>
        )}
      </div>
    </article>
  );
}

function NoteSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="animate-pulse space-y-6"
    >
      <span className="sr-only">Loading the note…</span>
      <div className="h-4 w-20 rounded bg-border" />
      <div className="h-9 w-2/3 rounded bg-border" />
      <div className="h-4 w-64 rounded bg-border" />
      <div className="h-48 w-full rounded-xl bg-border" />
    </div>
  );
}
