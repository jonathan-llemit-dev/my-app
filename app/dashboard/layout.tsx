import type { Metadata } from "next";
import { Suspense } from "react";
import Sidebar from "@/components/dashboard/Sidebar";

/**
 * The dashboard is private, so it asks crawlers to stay out even though the
 * proxy would redirect them. `noindex` here is inherited by every page below.
 *
 * The user read lives inside the Sidebar's own <Suspense>, not at the top of
 * this layout: a top-level `await` on cookies would hold the whole segment,
 * including `children`, behind that request.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-6 md:grid-cols-[240px_minmax(0,1fr)] md:items-start">
      <Suspense fallback={<SidebarSkeleton />}>
        <Sidebar />
      </Suspense>

      <div className="min-w-0">{children}</div>
    </div>
  );
}

/**
 * Matches the sidebar's box: a 36px avatar row, two nav rows, a divider, and
 * two footer rows, so the real sidebar swaps in without shifting the content.
 */
function SidebarSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="animate-pulse rounded-xl border border-border bg-card p-4"
    >
      <div className="flex items-center gap-3 border-b border-border pb-4">
        <div className="size-9 rounded-full bg-border" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="h-3.5 w-24 rounded bg-border" />
          <div className="h-3 w-32 rounded bg-border" />
        </div>
      </div>
      <div className="mt-4 space-y-2">
        <div className="h-9 w-full rounded-md bg-border" />
        <div className="h-9 w-full rounded-md bg-border" />
      </div>
      <div className="mt-4 space-y-2 border-t border-border pt-4">
        <div className="h-9 w-full rounded-md bg-border" />
        <div className="h-9 w-full rounded-md bg-border" />
      </div>
    </div>
  );
}
