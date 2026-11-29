export function AuthFormSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="mt-6 space-y-4">
      <span className="sr-only">Loading form…</span>

      {[0, 1].map((index) => (
        <div key={index} className="space-y-1.5">
          <div className="h-4 w-20 animate-pulse rounded bg-border" />
          <div className="h-10 w-full animate-pulse rounded bg-border" />
        </div>
      ))}

      <div className="h-10 w-full animate-pulse rounded bg-border" />
    </div>
  );
}
