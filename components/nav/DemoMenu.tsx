"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { demoLinks, isActiveLink } from "./links";

export function DemoMenu() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const hasActiveDemo = demoLinks.some((link) =>
    isActiveLink(pathname, link.href),
  );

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

  return (
    <div
      ref={containerRef}
      className="relative"
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="demo-menu"
        className={`text-sm font-medium transition-colors ${
          hasActiveDemo
            ? "text-primary"
            : "text-muted hover:text-primary"
        }`}
      >
        Demos <span aria-hidden="true">▾</span>
      </button>

      {open ? (
        <ul
          id="demo-menu"
          className="absolute left-0 top-full z-50 mt-2 w-52 rounded-lg border border-border bg-card p-1 shadow-lg"
        >
          {demoLinks.map((link) => {
            const active = isActiveLink(pathname, link.href);

            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`block rounded px-3 py-2 text-sm ${
                    active
                      ? "bg-border text-primary"
                      : "text-muted hover:bg-border hover:text-foreground"
                  }`}
                >
                  {link.label}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
