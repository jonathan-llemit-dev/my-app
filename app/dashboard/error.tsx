"use client";

import { useEffect } from "react";

/**
 * Catches a throw from /dashboard, /dashboard/settings, and anything nested
 * below this segment. The dashboard layout (and its sidebar) stays mounted,
 * which is why this card sits in the content column.
 *
 * `retry` re-fetches and re-renders the segment (Next 16.3+); `reset` only
 * clears the error state without re-fetching, so it would show stale data.
 */
export default function DashboardError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error("[dashboard] render failed", error);
  }, [error]);

  return (
    <div className="rounded-xl border border-danger/40 bg-danger/10 p-6">
      <h1 className="text-lg font-semibold text-foreground">
        The dashboard could not load
      </h1>
      <p className="mt-2 text-sm text-muted">
        A session or database read failed. Try again; if it keeps failing, sign
        out and back in.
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
