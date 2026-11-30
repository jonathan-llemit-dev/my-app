import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth/dal";
import { getDashboardOverview } from "@/lib/dashboard/data";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Your account overview.",
};

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      <header>
        <h1 className="page-heading">Dashboard</h1>
        <p className="mt-1 text-muted">Your account at a glance.</p>
      </header>

      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent />
      </Suspense>
    </div>
  );
}

async function DashboardContent() {
  const user = await requireUser();
  const overview = getDashboardOverview(user.id);

  if (!overview) {
    // `requireUser()` already redirected if the session's user row was gone,
    // so this is a "cannot happen" guard, not a user-facing state.
    throw new Error("Dashboard overview could not be loaded.");
  }

  const { counts } = overview;

  return (
    <div className="space-y-8">
      <p className="text-muted">
        Hello, <span className="font-medium text-foreground">{user.name}</span>.
        You have been a member since {formatDate(overview.memberSince)}.
      </p>

      <section aria-labelledby="notes-heading">
        <h2
          id="notes-heading"
          className="text-lg font-semibold text-foreground"
        >
          Your notes
        </h2>
        <p className="mt-1 text-sm text-muted">
          Counts from the notes table. They update on your next visit after a
          note is created, deleted, or its status changes.
        </p>

        <dl className="mt-4 grid gap-4 sm:grid-cols-3">
          <Stat label="All notes" value={counts.total} />
          <Stat label="Drafts" value={counts.drafts} />
          <Stat label="Published" value={counts.published} />
        </dl>

        <Link
          href="/dashboard/notes"
          className="mt-4 inline-block text-sm font-medium text-primary hover:underline"
        >
          Open notes →
        </Link>
      </section>

      <section aria-labelledby="quick-links-heading">
        <h2
          id="quick-links-heading"
          className="text-lg font-semibold text-foreground"
        >
          Quick links
        </h2>

        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          <li>
            <Link
              href="/dashboard/notes"
              className="block h-full rounded-xl border border-border bg-card p-5 shadow-sm transition-colors hover:border-primary"
            >
              <span className="block text-sm font-medium text-foreground">
                Notes
              </span>
              <span className="mt-1 block text-sm text-muted">
                Create, search, filter, and manage your notes.
              </span>
            </Link>
          </li>
          <li>
            <Link
              href="/dashboard/settings"
              className="block h-full rounded-xl border border-border bg-card p-5 shadow-sm transition-colors hover:border-primary"
            >
              <span className="block text-sm font-medium text-foreground">
                Account settings
              </span>
              <span className="mt-1 block text-sm text-muted">
                Profile, password, sessions, and deletion.
              </span>
            </Link>
          </li>
          <li>
            <Link
              href="/"
              className="block h-full rounded-xl border border-border bg-card p-5 shadow-sm transition-colors hover:border-primary"
            >
              <span className="block text-sm font-medium text-foreground">
                Back to the site
              </span>
              <span className="mt-1 block text-sm text-muted">
                The public pages and the demos.
              </span>
            </Link>
          </li>
          <li>
            <Link
              href="/crud"
              className="block h-full rounded-xl border border-border bg-card p-5 shadow-sm transition-colors hover:border-primary"
            >
              <span className="block text-sm font-medium text-foreground">
                CRUD explainer
              </span>
              <span className="mt-1 block text-sm text-muted">
                How the notes CRUD works, and what comes next.
              </span>
            </Link>
          </li>
        </ul>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1 text-3xl font-bold text-foreground">{value}</dd>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="space-y-8">
      <span className="sr-only">Loading your dashboard…</span>

      <div className="h-5 w-72 max-w-full animate-pulse rounded bg-border" />

      <div className="space-y-4">
        <div className="h-6 w-32 animate-pulse rounded bg-border" />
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
      </div>
    </div>
  );
}
