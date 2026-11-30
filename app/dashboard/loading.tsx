// Segment-level fallback for /dashboard and every nested page below it. It
// renders inside the dashboard layout, so the sidebar stays on screen.
export default function Loading() {
  return (
    <div aria-busy="true" aria-live="polite" className="space-y-8">
      <span className="sr-only">Loading dashboard…</span>

      <div className="animate-pulse space-y-3">
        <div className="h-9 w-56 rounded bg-border" />
        <div className="h-4 w-72 max-w-full rounded bg-border" />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((card) => (
          <div
            key={card}
            className="animate-pulse rounded-xl border border-border bg-card p-5"
          >
            <div className="h-4 w-20 rounded bg-border" />
            <div className="mt-2 h-8 w-12 rounded bg-border" />
          </div>
        ))}
      </div>

      <div className="animate-pulse space-y-3">
        <div className="h-4 w-full rounded bg-border" />
        <div className="h-4 w-2/3 rounded bg-border" />
      </div>
    </div>
  );
}
