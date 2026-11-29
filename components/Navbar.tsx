"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { logoutAction } from "@/lib/auth/actions";
import { ThemeToggle } from "./theme-toggle";
import { DemoMenu } from "./nav/DemoMenu";
import { UserMenu } from "./nav/UserMenu";
import { demoLinks, isActiveLink, primaryLinks } from "./nav/links";

export type NavbarUser = {
  id: string;
  name: string;
};

type NavbarProps = {
  user: NavbarUser | null;
};

export default function Navbar({ user }: NavbarProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <nav className="sticky top-0 z-50 border-b border-border bg-card shadow-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="text-xl font-bold text-foreground">
          MyApp
        </Link>

        <div className="flex items-center gap-3">
          <ul className="hidden items-center gap-5 lg:flex">
            {primaryLinks.map((link) => {
              const active = isActiveLink(pathname, link.href);

              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={
                      active
                        ? "text-sm font-medium text-primary"
                        : "text-sm font-medium text-muted hover:text-primary"
                    }
                  >
                    {link.label}
                  </Link>
                </li>
              );
            })}

            <li>
              <DemoMenu />
            </li>
          </ul>

          <div className="flex items-center gap-1">
            <ThemeToggle />
            <UserMenu user={user} />

            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              className="rounded p-2 text-muted hover:bg-border lg:hidden"
              aria-label="Toggle menu"
              aria-expanded={open}
              aria-controls="mobile-menu"
            >
              {open ? "✕" : "☰"}
            </button>
          </div>
        </div>
      </div>

      {open ? (
        <div
          id="mobile-menu"
          className="border-t border-border bg-card lg:hidden"
        >
          <ul className="flex flex-col px-4 py-2">
            {primaryLinks.map((link) => {
              const active = isActiveLink(pathname, link.href);

              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`block rounded px-2 py-2 text-sm font-medium ${
                      active
                        ? "bg-border text-primary"
                        : "text-muted hover:bg-border hover:text-primary"
                    }`}
                  >
                    {link.label}
                  </Link>
                </li>
              );
            })}

            <li className="mt-1 border-t border-border pt-1">
              <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-muted">
                Demos
              </p>
              {demoLinks.map((link) => {
                const active = isActiveLink(pathname, link.href);

                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`block rounded px-2 py-2 text-sm font-medium ${
                      active
                        ? "bg-border text-primary"
                        : "text-muted hover:bg-border hover:text-primary"
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </li>

            <li className="mt-1 border-t border-border pt-1">
              {user ? (
                <>
                  <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-muted">
                    {user.name}
                  </p>
                  <Link
                    href="/dashboard"
                    onClick={() => setOpen(false)}
                    className="block rounded px-2 py-2 text-sm font-medium text-muted hover:bg-border hover:text-primary"
                  >
                    Dashboard
                  </Link>
                  <Link
                    href="/dashboard/settings"
                    onClick={() => setOpen(false)}
                    className="block rounded px-2 py-2 text-sm font-medium text-muted hover:bg-border hover:text-primary"
                  >
                    Settings
                  </Link>
                  <form action={logoutAction}>
                    <button
                      type="submit"
                      className="block w-full rounded px-2 py-2 text-left text-sm font-medium text-danger hover:bg-danger/10"
                    >
                      Sign out
                    </button>
                  </form>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setOpen(false)}
                    className="block rounded px-2 py-2 text-sm font-medium text-muted hover:bg-border hover:text-primary"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setOpen(false)}
                    className="block rounded px-2 py-2 text-sm font-medium text-primary hover:bg-border"
                  >
                    Register
                  </Link>
                </>
              )}
            </li>
          </ul>
        </div>
      ) : null}
    </nav>
  );
}
