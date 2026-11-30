"use client";

import Link from "next/link";
import { useState, useOptimistic, useTransition } from "react";
import { FormMessage } from "@/components/auth/FormMessage";
import { deleteNoteAction, toggleNoteStatusAction } from "@/lib/notes/actions";
import type { NoteListItem, NoteStatus } from "@/lib/notes/types";

type OptimisticAction =
  | { type: "delete"; id: string }
  | { type: "status"; id: string; status: NoteStatus };

/**
 * Optimistic list. `useOptimistic` shows the expected result immediately, then
 * the server's re-render (caused by `updateTag` in the action) replaces it.
 * When the transition ends without the server confirming, React discards the
 * optimistic value automatically — that is the rollback, with no manual state.
 *
 * `updatedAtLabel` arrives preformatted from the server so this component never
 * formats a date: a different time zone on the client would otherwise cause a
 * hydration mismatch.
 */
export default function NoteList({ notes }: { notes: NoteListItem[] }) {
  const [optimisticNotes, applyOptimistic] = useOptimistic(
    notes,
    (state, action: OptimisticAction) => {
      if (action.type === "delete") {
        return state.filter((note) => note.id !== action.id);
      }

      return state.map((note) =>
        note.id === action.id ? { ...note, status: action.status } : note,
      );
    },
  );
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  function handleDelete(note: NoteListItem) {
    if (
      !window.confirm(
        `Delete "${note.title}"? This cannot be undone.`,
      )
    ) {
      return;
    }

    startTransition(async () => {
      applyOptimistic({ type: "delete", id: note.id });
      const result = await deleteNoteAction(note.id);
      setMessage(result.ok ? null : result.message);
    });
  }

  function handleToggle(note: NoteListItem) {
    const nextStatus: NoteStatus =
      note.status === "published" ? "draft" : "published";

    startTransition(async () => {
      applyOptimistic({ type: "status", id: note.id, status: nextStatus });
      const result = await toggleNoteStatusAction(note.id, nextStatus);
      setMessage(result.ok ? null : result.message);
    });
  }

  return (
    <div className="space-y-4">
      <FormMessage message={message ?? undefined} tone="error" />

      <ul className="space-y-3">
        {optimisticNotes.map((note) => (
          <li
            key={note.id}
            className="rounded-xl border border-border bg-card p-4 shadow-sm"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-base font-semibold text-foreground">
                  <Link
                    href={`/dashboard/notes/${note.id}`}
                    className="hover:text-primary"
                  >
                    {note.title}
                  </Link>
                </h3>
                <p className="mt-1 line-clamp-3 whitespace-pre-wrap break-words text-sm text-muted">
                  {note.body || "No content yet."}
                </p>
                <p className="mt-2 text-xs text-muted">
                  Updated {note.updatedAtLabel}
                </p>
              </div>

              <StatusBadge status={note.status} />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
              <button
                type="button"
                onClick={() => handleToggle(note)}
                disabled={isPending}
                className="rounded-md border border-border px-3 py-1.5 font-medium text-foreground transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-60"
              >
                {note.status === "published" ? "Move to draft" : "Publish"}
              </button>

              <Link
                href={`/dashboard/notes/${note.id}/edit`}
                className="rounded-md border border-border px-3 py-1.5 font-medium text-foreground transition-colors hover:border-primary"
              >
                Edit
              </Link>

              <button
                type="button"
                onClick={() => handleDelete(note)}
                disabled={isPending}
                aria-label={`Delete ${note.title}`}
                className="rounded-md px-3 py-1.5 font-medium text-danger transition-colors hover:bg-danger/10 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function StatusBadge({ status }: { status: NoteStatus }) {
  return (
    <span
      className={
        status === "published"
          ? "rounded-full bg-success/10 px-2.5 py-1 text-xs font-medium text-success"
          : "rounded-full bg-border px-2.5 py-1 text-xs font-medium text-muted"
      }
    >
      {status === "published" ? "Published" : "Draft"}
    </span>
  );
}
