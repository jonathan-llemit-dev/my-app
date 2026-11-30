// Segment-level fallback for /dashboard/settings. It renders inside the
// dashboard layout, so the sidebar is already on screen; this only covers the
// settings content.
export default function Loading() {
  return (
    <div aria-busy="true" aria-live="polite" className="space-y-6">
      <span className="sr-only">Loading your settings…</span>

      <div className="animate-pulse space-y-3">
        <div className="h-9 w-40 rounded bg-border" />
        <div className="h-4 w-80 max-w-full rounded bg-border" />
      </div>

      {[0, 1, 2, 3].map((card) => (
        <div
          key={card}
          className="animate-pulse rounded-xl border border-border bg-card p-6"
        >
          <div className="h-5 w-40 rounded bg-border" />
          <div className="mt-3 h-4 w-full max-w-md rounded bg-border" />
          <div className="mt-6 h-10 w-full rounded bg-border" />
          <div className="mt-4 h-9 w-32 rounded bg-border" />
        </div>
      ))}
    </div>
  );
}
