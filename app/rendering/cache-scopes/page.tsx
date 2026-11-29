import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { cacheLife } from "next/cache";
import { clearSession, startSession } from "./actions";

export const metadata: Metadata = {
  title: "Cache scopes",
  description:
    "use cache, use cache: remote, and use cache: private — who shares each result, where it lives, and what it costs.",
};

const stamp = () => new Date().toISOString().slice(11, 19);

// 1 ── Shared, on the machine that rendered it ────────────────────────────────
// One value for every visitor, stored in this instance's memory (or in the
// `default` cache handler if one is configured).
async function getSharedSnapshot() {
  "use cache";
  cacheLife("hours");

  return { computedAt: stamp(), scope: "this server instance" };
}

// 2 ── Shared, in a place every instance can reach ────────────────────────────
// Identical code; the only difference is WHICH handler stores it: `remote`.
// Without a configured handler this falls back to the same in-memory LRU, so it
// looks identical here — the payoff appears when several instances share one
// remote store.
async function getRemoteSnapshot() {
  "use cache: remote";
  cacheLife("hours");

  return { computedAt: stamp(), scope: "the remote handler" };
}

// 3 ── Per browser, never stored on the server ────────────────────────────────
// The one scope allowed to read the request directly. In production the result
// is not written to a server cache at all: it can be reused within this request,
// and the browser's router may keep it for `stale` seconds.
async function getPrivateSnapshot() {
  "use cache: private";
  cacheLife({ stale: 60 });

  const sessionId = (await cookies()).get("session-id")?.value ?? "guest";

  return { computedAt: stamp(), sessionId };
}

function Card({
  title,
  badge,
  badgeClass,
  children,
}: {
  title: string;
  badge: string;
  badgeClass: string;
  children: React.ReactNode;
}) {
  return (
    <article className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-mono text-sm font-semibold text-foreground">{title}</h2>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeClass}`}>
          {badge}
        </span>
      </div>
      <div className="mt-3">{children}</div>
    </article>
  );
}

function PanelSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="animate-pulse">
      <span className="sr-only">Computing this panel…</span>
      <div className="h-6 w-24 rounded bg-border" />
      <div className="mt-2 h-4 w-full rounded bg-border" />
      <div className="mt-1 h-4 w-2/3 rounded bg-border" />
    </div>
  );
}

async function SharedPanel() {
  const { computedAt } = await getSharedSnapshot();

  return (
    <Card title="use cache" badge="everyone" badgeClass="bg-primary/10 text-primary">
      <p className="font-mono text-lg font-semibold text-foreground">{computedAt} UTC</p>
      <p className="mt-2 text-xs text-muted">
        One value for every visitor, kept in the memory of the instance that
        computed it.
      </p>
    </Card>
  );
}

async function RemotePanel() {
  const { computedAt } = await getRemoteSnapshot();

  return (
    <Card
      title="use cache: remote"
      badge="everyone"
      badgeClass="bg-primary/10 text-primary"
    >
      <p className="font-mono text-lg font-semibold text-foreground">{computedAt} UTC</p>
      <p className="mt-2 text-xs text-muted">
        Same data, different storage: the <code>remote</code> handler, which every
        instance can read.
      </p>
      <p className="mt-2 rounded bg-border px-2 py-1 text-xs text-foreground">
        No <code>cacheHandlers</code> configured here, so this is the same in-memory
        LRU as above — identical by design, not by accident.
      </p>
    </Card>
  );
}

async function PrivatePanel() {
  const { computedAt, sessionId } = await getPrivateSnapshot();

  return (
    <Card title="use cache: private" badge="just you" badgeClass="bg-accent/10 text-accent-fg">
      <p className="font-mono text-lg font-semibold text-foreground">{computedAt} UTC</p>
      <p className="mt-2 text-xs text-muted">
        Session{" "}
        <span className="font-mono font-semibold text-foreground">{sessionId}</span>{" "}
        — read with <code>cookies()</code> from inside the cached function.
      </p>
      <p className="mt-2 rounded bg-border px-2 py-1 text-xs text-foreground">
        In production this is <strong>not</strong> stored on the server between
        requests, so the time usually changes on every reload.
      </p>
    </Card>
  );
}

export default function CacheScopesPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header>
        <nav className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <Link href="/rendering" className="font-medium text-primary hover:underline">
            ← Rendering concepts
          </Link>
        </nav>

        <h1 className="page-heading">Where should this data be cached?</h1>
        <p className="mt-2 max-w-2xl text-muted">
          Not every cache is shared. Pick the wrong scope and you either leak one
          person&apos;s data to everyone, or pay to recompute something that never
          changes. There are three scopes, and the code looks almost the same in
          all of them.
        </p>
      </header>

      {/* ── The three scopes ───────────────────────────────────────────── */}
      <section className="grid gap-4 md:grid-cols-3">
        <SharedPanel />
        <RemotePanel />
        <Suspense fallback={<PanelSkeleton />}>
          <PrivatePanel />
        </Suspense>
      </section>

      {/* ── Session controls ───────────────────────────────────────────── */}
      <section className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">Your identity</h2>
        <p className="mt-2 text-sm text-muted">
          The private panel needs something to be private <em>about</em>. These
          buttons write a session cookie from a Server Action — the only place a
          cookie can be set. Starting again <strong className="text-foreground">replaces</strong>{" "}
          the value: a session here is one cookie string, and nothing server-side
          remembers the previous one. It is set{" "}
          <code className="text-foreground">httpOnly</code>, so it shows up under
          DevTools → Application → Cookies but <em>not</em> in{" "}
          <code className="text-foreground">document.cookie</code>.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <form action={startSession}>
            <button
              type="submit"
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-fg transition-colors hover:bg-primary-hover"
            >
              Start a session
            </button>
          </form>
          <form action={clearSession}>
            <button
              type="submit"
              className="rounded-md border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-primary hover:text-primary"
            >
              Clear session
            </button>
          </form>
        </div>
      </section>

      {/* ── Try it ─────────────────────────────────────────────────────── */}
      <section className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">Try it</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-muted">
          <li>
            Reload a few times. The first two timestamps stay put; the{" "}
            <strong className="text-foreground">private</strong> one moves on every
            reload in production, because nothing was stored on the server.
          </li>
          <li>
            Click <strong className="text-foreground">Start a session</strong>: only the{" "}
            <strong className="text-foreground">private</strong> timestamp moves. The two
            cached panels keep theirs, because the action calls{" "}
            <code className="text-foreground">refresh()</code> — re-run the dynamic
            work — rather than <code className="text-foreground">revalidatePath</code>,
            which would throw their cache entries away. Reload and the session id
            follows <em>your browser</em>; a different browser gets its own.
          </li>
          <li>
            Clear the session and reload. You are back to{" "}
            <code className="text-foreground">guest</code> — the private result is
            keyed by the cookie, so it cannot leak into someone else&apos;s.
          </li>
          <li>
            Compare with <code className="text-foreground">npm run dev</code>: there
            the private panel <em>does</em> get reused between matching requests,
            which is the one place dev and production genuinely disagree.
          </li>
        </ol>
      </section>

      {/* ── Comparison ─────────────────────────────────────────────────── */}
      <section className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium"> </th>
              <th scope="col" className="px-4 py-3 font-mono text-xs font-medium">
                use cache
              </th>
              <th scope="col" className="px-4 py-3 font-mono text-xs font-medium">
                use cache: remote
              </th>
              <th scope="col" className="px-4 py-3 font-mono text-xs font-medium">
                use cache: private
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-muted">
            <tr>
              <td className="px-4 py-3 text-foreground">Who sees the result</td>
              <td className="px-4 py-3">Everyone</td>
              <td className="px-4 py-3">Everyone</td>
              <td className="px-4 py-3">One browser</td>
            </tr>
            <tr>
              <td className="px-4 py-3 text-foreground">A second tab</td>
              <td className="px-4 py-3">Same value</td>
              <td className="px-4 py-3">Same value</td>
              <td className="px-4 py-3">
                Same session — a cookie belongs to the browser, not the tab
              </td>
            </tr>
            <tr>
              <td className="px-4 py-3 text-foreground">A private window</td>
              <td className="px-4 py-3">Same value</td>
              <td className="px-4 py-3">Same value</td>
              <td className="px-4 py-3">
                Its own session — separate cookie store
              </td>
            </tr>
            <tr>
              <td className="px-4 py-3 text-foreground">Stored in</td>
              <td className="px-4 py-3">Instance memory (or your handler)</td>
              <td className="px-4 py-3">The remote handler</td>
              <td className="px-4 py-3">Nothing, server-side</td>
            </tr>
            <tr>
              <td className="px-4 py-3 text-foreground">
                <code className="text-foreground">cookies()</code> inside?
              </td>
              <td className="px-4 py-3">No — pass values as arguments</td>
              <td className="px-4 py-3">No — pass values as arguments</td>
              <td className="px-4 py-3 text-foreground">Yes</td>
            </tr>
            <tr>
              <td className="px-4 py-3 text-foreground">Survives a restart</td>
              <td className="px-4 py-3">No</td>
              <td className="px-4 py-3">Yes, if the store does</td>
              <td className="px-4 py-3">Irrelevant</td>
            </tr>
            <tr>
              <td className="px-4 py-3 text-foreground">Survives a deploy</td>
              <td className="px-4 py-3">No</td>
              <td className="px-4 py-3">No</td>
              <td className="px-4 py-3">Irrelevant</td>
            </tr>
            <tr>
              <td className="px-4 py-3 text-foreground">Extra cost</td>
              <td className="px-4 py-3">None</td>
              <td className="px-4 py-3">Network lookup + storage</td>
              <td className="px-4 py-3">None</td>
            </tr>
          </tbody>
        </table>
      </section>

      {/* ── Best practices / gotchas ───────────────────────────────────── */}
      <section className="grid gap-4 md:grid-cols-2">
        <article className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-semibold text-foreground">Best practices</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>
              Start with <code className="text-foreground">use cache</code>. It is the
              right answer for shared, non-personal data until proven otherwise.
            </li>
            <li>
              Reach for <code className="text-foreground">remote</code> only when the
              in-memory hit rate is the problem: many instances, a rate-limited API,
              or an expensive upstream.
            </li>
            <li>
              Never put <code className="text-foreground">cookies()</code> or{" "}
              <code className="text-foreground">headers()</code> in a shared scope.
              Read them outside and pass the value in — it becomes part of the key.
            </li>
            <li>
              Use <code className="text-foreground">private</code> when a function must
              read the request itself and refactoring it into arguments is
              impractical. It cannot leak, because the server never stores it.
            </li>
            <li>Give every scope an explicit cacheLife; the implicit default hides your lifetime.</li>
          </ul>
        </article>

        <article className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-semibold text-foreground">Gotchas</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>
              <code className="text-foreground">remote</code> with no{" "}
              <code className="text-foreground">cacheHandlers</code> is just the
              in-memory LRU. The directive is a routing decision, not a storage
              guarantee.
            </li>
            <li>
              <code className="text-foreground">private</code> behaves differently in
              dev: Next keeps a cookie-keyed memory entry and may serve it once more.
              Trust <code className="text-foreground">npm start</code>, not{" "}
              <code className="text-foreground">next dev</code>.
            </li>
            <li>
              <code className="text-foreground">connection()</code> is banned inside
              both shared and private cache scopes.
            </li>
            <li>
              Per-user arguments defeat a shared cache:{" "}
              <code className="text-foreground">getCart(userId)</code> creates one
              entry per user. Shared storage, private-shaped keys.
            </li>
            <li>
              Every deploy invalidates everything — the build id is part of the key.
            </li>
          </ul>
        </article>
      </section>

      <p className="text-sm text-muted">
        The data-level side of the same idea is at{" "}
        <Link href="/revalidation/production" className="font-medium text-primary hover:underline">
          /revalidation/production
        </Link>{" "}
        (tags and <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">updateTag</code>),
        and the lifetime side is at{" "}
        <Link href="/rendering/isr" className="font-medium text-primary hover:underline">
          /rendering/isr
        </Link>
        .
      </p>
    </div>
  );
}
