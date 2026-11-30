import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getNoteForCurrentUser } from "@/lib/notes/data";
import NoteForm from "../../NoteForm";

export const metadata: Metadata = {
  title: "Edit note",
  description: "Edit a note.",
};

type EditNotePageProps = {
  params: Promise<{ id: string }>;
};

export default function EditNotePage({ params }: EditNotePageProps) {
  return (
    <Suspense fallback={<EditSkeleton />}>
      <EditNoteContent params={params} />
    </Suspense>
  );
}

async function EditNoteContent({ params }: EditNotePageProps) {
  const { id } = await params;
  const note = await getNoteForCurrentUser(id);

  if (!note) notFound();

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/dashboard/notes/${note.id}`}
          className="text-sm font-medium text-muted hover:text-foreground"
        >
          ← Back to note
        </Link>
        <h1 className="page-heading mt-2">Edit note</h1>
        <p className="mt-1 text-muted">
          Changing the status here is the same write as the list&apos;s
          Publish button.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <NoteForm note={note} />
      </div>
    </div>
  );
}

function EditSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="animate-pulse space-y-6"
    >
      <span className="sr-only">Loading the note…</span>
      <div className="h-4 w-24 rounded bg-border" />
      <div className="h-9 w-40 rounded bg-border" />
      <div className="h-96 w-full rounded-xl bg-border" />
    </div>
  );
}
