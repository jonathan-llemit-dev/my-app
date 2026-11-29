"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { logoutAction } from "@/lib/auth/actions";

type NavbarUser = {
  id: string;
  name: string;
};

export function UserMenu({ user }: { user: NavbarUser | null }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target;

      if (target instanceof Node && !containerRef.current?.contains(target)) {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  if (!user) {
    return (
      <div className="hidden items-center gap-2 sm:flex">
        <Link
          href="/login"
          className="rounded-md px-3 py-1.5 text-sm font-medium text-muted transition-colors hover:text-foreground"
        >
          Sign in
        </Link>
        <Link
          href="/register"
          className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-fg transition-colors hover:bg-primary-hover"
        >
          Register
        </Link>
      </div>
    );
  }

  const firstName = user.name.trim().split(/\s+/)[0] || "Account";

  return (
    <div
      ref={containerRef}
      className="relative hidden sm:block"
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="account-menu"
        aria-label="Account menu"
        className="rounded-md px-3 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-border hover:text-foreground"
      >
        {firstName} <span aria-hidden="true">▾</span>
      </button>

      {open ? (
        <div
          id="account-menu"
          className="absolute right-0 top-full z-50 mt-2 w-48 rounded-lg border border-border bg-card p-1 shadow-lg"
        >
          <Link
            href="/dashboard"
            onClick={() => setOpen(false)}
            className="block rounded px-3 py-2 text-sm text-muted hover:bg-border hover:text-foreground"
          >
            Dashboard
          </Link>
          <Link
            href="/dashboard/settings"
            onClick={() => setOpen(false)}
            className="block rounded px-3 py-2 text-sm text-muted hover:bg-border hover:text-foreground"
          >
            Settings
          </Link>

          <form action={logoutAction}>
            <button
              type="submit"
              className="block w-full rounded px-3 py-2 text-left text-sm text-danger hover:bg-danger/10"
            >
              Sign out
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
