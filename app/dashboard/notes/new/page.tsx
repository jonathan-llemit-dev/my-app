import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth/dal";
import NoteForm from "../NoteForm";

export const metadata: Metadata = {
  title: "New note",
  description: "Create a note.",
};

export default function NewNotePage() {
  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard/notes"
          className="text-sm font-medium text-muted hover:text-foreground"
        >
          ← Notes
        </Link>
        <h1 className="page-heading mt-2">New note</h1>
        <p className="mt-1 text-muted">
          Give it a title now; you can edit the body later.
        </p>
      </div>

      <Suspense fallback={<NoteFormSkeleton />}>
        <NewNoteContent />
      </Suspense>
    </div>
  );
}

async function NewNoteContent() {
  // The action re-checks the session too. This check keeps the page itself
  // honest: a layout is not a security boundary.
  await requireUser();

  return (
    <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
      <NoteForm />
    </div>
  );
}

function NoteFormSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="animate-pulse space-y-5 rounded-xl border border-border bg-card p-6"
    >
      <span className="sr-only">Loading the note form…</span>
      <div className="space-y-2">
        <div className="h-4 w-12 rounded bg-border" />
        <div className="h-10 w-full rounded bg-border" />
      </div>
      <div className="space-y-2">
        <div className="h-4 w-12 rounded bg-border" />
        <div className="h-48 w-full rounded bg-border" />
      </div>
      <div className="h-10 w-full rounded bg-border" />
      <div className="h-10 w-40 rounded bg-border" />
    </div>
  );
}
