"use client";

import { useEffect } from "react";

/**
 * Catches a throw from the notes list and everything nested below it. Handled
 * failures (a note deleted by another tab, a validation error) return a state
 * instead of throwing, so this boundary is only for the unexpected.
 */
export default function NotesError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error("[notes] render failed", error);
  }, [error]);

  return (
    <div className="rounded-xl border border-danger/40 bg-danger/10 p-6">
      <h1 className="text-lg font-semibold text-foreground">
        Your notes could not load
      </h1>
      <p className="mt-2 text-sm text-muted">
        A database read failed. Try again; if it keeps failing, sign out and back
        in.
      </p>

      <button
        type="button"
        onClick={() => retry()}
        className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-fg transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        Try again
      </button>
    </div>
  );
}
