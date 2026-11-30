// The detail page is its own segment, so it gets a skeleton shaped like an
// article rather than the list's card stack.
export default function Loading() {
  return (
    <div aria-busy="true" aria-live="polite" className="animate-pulse space-y-6">
      <span className="sr-only">Loading the note…</span>

      <div className="flex items-center justify-between gap-3">
        <div className="h-4 w-20 rounded bg-border" />
        <div className="h-10 w-28 rounded bg-border" />
      </div>

      <div className="h-9 w-2/3 rounded bg-border" />
      <div className="h-4 w-64 rounded bg-border" />

      <div className="h-64 w-full rounded-xl bg-border" />
    </div>
  );
}
