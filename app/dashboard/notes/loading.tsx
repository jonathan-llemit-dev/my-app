// Segment fallback for /dashboard/notes and its nested pages. The dashboard
// layout (sidebar) is already on screen; this only covers the list area.
export default function Loading() {
  return (
    <div aria-busy="true" aria-live="polite" className="space-y-6">
      <span className="sr-only">Loading your notes…</span>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="animate-pulse space-y-3">
          <div className="h-9 w-32 rounded bg-border" />
          <div className="h-4 w-80 max-w-full rounded bg-border" />
        </div>
        <div className="h-10 w-28 animate-pulse rounded bg-border" />
      </div>

      <div className="h-10 w-full animate-pulse rounded bg-border" />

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
