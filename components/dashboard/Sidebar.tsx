import Link from "next/link";
import { getOptionalUser } from "@/lib/auth/dal";

/**
 * The sidebar reads the session, so it lives inside the dashboard layout's
 * <Suspense>. `getOptionalUser` keeps a database hiccup from blanking the whole
 * dashboard shell; the page's own `requireUser()` is still the real gate.
 */
export default async function Sidebar() {
  const user = await getOptionalUser();

  return (
    <aside className="rounded-xl border border-border bg-card p-4 shadow-sm md:sticky md:top-20">
      {user ? (
        <div className="flex items-center gap-3 border-b border-border pb-4">
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-fg"
          >
            {user.name.trim().charAt(0).toUpperCase() || "?"}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-foreground">
              {user.name}
            </p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
        </div>
      ) : null}

      <nav aria-label="Dashboard" className="mt-4 space-y-1">
        <Link
          href="/dashboard"
          className="block rounded-md px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-border hover:text-foreground"
        >
          Overview
        </Link>
        <Link
          href="/dashboard/notes"
          className="block rounded-md px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-border hover:text-foreground"
        >
          Notes
        </Link>
        <Link
          href="/dashboard/settings"
          className="block rounded-md px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-border hover:text-foreground"
        >
          Settings
        </Link>
      </nav>

      <div className="mt-4 space-y-1 border-t border-border pt-4">
        <Link
          href="/"
          className="block rounded-md px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-border hover:text-foreground"
        >
          Back to site
        </Link>
      </div>
    </aside>
  );
}
