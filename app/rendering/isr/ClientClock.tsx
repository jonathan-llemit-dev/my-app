"use client";

import { useSyncExternalStore } from "react";

// A live clock has to be read in the browser. Reading it during render on the
// server aborts the prerender ("Next.js encountered the unstable value
// `new Date()`"), so `getServerSnapshot` returns null and the server HTML shows
// a dash. React hydrates against that same server snapshot, so there is no
// mismatch, and only then switches to the ticking value.
function subscribe(onChange: () => void) {
  const id = setInterval(onChange, 1000);
  return () => clearInterval(id);
}

// Seconds, not milliseconds: the snapshot must stay identical between notifies,
// otherwise React re-renders in a loop.
const getSnapshot = (): number | null => Math.floor(Date.now() / 1000);
const getServerSnapshot = (): number | null => null;

export default function ClientClock() {
  const seconds = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  return (
    <span className="font-mono text-lg font-semibold text-foreground">
      {seconds === null
        ? "—"
        : `${new Date(seconds * 1000).toISOString().slice(11, 19)} UTC`}
    </span>
  );
}
