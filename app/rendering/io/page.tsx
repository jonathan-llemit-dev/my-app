import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { cacheLife, io } from "next/cache";

export const metadata: Metadata = {
  title: "Request-time values (io)",
  description:
    "Produce a value per request on the server with io(), instead of freezing it at build time.",
};

// ── A build-time value ──────────────────────────────────────────────────────
// Inside a cache scope the clock read is legal and the result is frozen into
// the prerendered HTML. Everyone sees this same stamp until you redeploy.
async function getBuildStamp() {
  "use cache";
  cacheLife("max");
  return new Date().toISOString().slice(11, 23);
}

// ── A request-time value ────────────────────────────────────────────────────
// `await io()` is the signpost: prerendering stops here, so everything below
// runs when a visitor actually arrives. Without that line this function would
// abort the build with "Next.js encountered the unstable value `new Date()`".
async function getRequestStamp() {
  await io();

  // Read the value the moment the request is handled.
  const at = new Date().toISOString().slice(11, 23);
  // Not just clocks: any synchronous side channel behaves the same way.
  // A "bucket" assigned once per request is the classic A/B-test use case.
  const bucket = Math.random() < 0.5 ? "A" : "B";

  // Artificial pause, and the only fake thing on this page. A clock read takes
  // about a millisecond, so without this the fallback below would be a single
  // frame and you would never see that the page arrived in pieces. Delete these
  // two lines to watch the streaming disappear.
  await new Promise((resolve) => setTimeout(resolve, 700));

  return { at, bucket };
}

async function RequestStamp() {
  const { at, bucket } = await getRequestStamp();

  return (
    <div>
      <p className="font-mono text-2xl font-semibold text-foreground">
        {at} <span className="text-sm font-normal text-muted">UTC</span>
      </p>
      <p className="mt-1 text-sm text-muted">
        Bucket <span className="font-mono font-semibold text-foreground">{bucket}</span>{" "}
        — assigned once for this request
      </p>
    </div>
  );
}

// Same height as <RequestStamp>, so the card does not jump when it arrives.
function RequestStampSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="animate-pulse">
      <span className="sr-only">Computing this request&apos;s value…</span>
      <div className="h-8 w-40 rounded bg-border" />
      <div className="mt-2 h-5 w-52 rounded bg-border" />
    </div>
  );
}

export default async function RequestTimePage() {
  const buildAt = await getBuildStamp();

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header>
        <nav className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <Link href="/rendering" className="font-medium text-primary hover:underline">
            ← Rendering concepts
          </Link>
          <span aria-hidden="true" className="text-muted">
            /
          </span>
          <Link href="/rendering/ssg" className="text-muted hover:text-primary">
            SSG
          </Link>
          <Link href="/rendering/isr" className="text-muted hover:text-primary">
            ISR
          </Link>
        </nav>

        <h1 className="page-heading">Request-time values</h1>
        <p className="mt-2 max-w-2xl text-muted">
          Sometimes a value must be computed <em>when someone asks</em>, not when
          you deployed. Reading a clock during the build is an error, so you say so
          on purpose: <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">await io()</code>{" "}
          draws a line — everything after it runs per request.
        </p>
      </header>

      {/* ── The demo ───────────────────────────────────────────────────── */}
      <section className="grid gap-4 sm:grid-cols-2">
        <article className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">
            Frozen at build
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-foreground">
            {buildAt} <span className="text-sm font-normal text-muted">UTC</span>
          </p>
          <p className="mt-1 text-sm text-muted">
            Captured in a <code className="text-foreground">&quot;use cache&quot;</code>{" "}
            scope. Every visitor gets this exact value.
          </p>
        </article>

        <article className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">
            Computed for this request
          </p>
          <div className="mt-2">
            <Suspense fallback={<RequestStampSkeleton />}>
              <RequestStamp />
            </Suspense>
          </div>
          <p className="mt-1 text-sm text-muted">
            Produced after <code className="text-foreground">await io()</code>.
            Refresh and it changes; the left card does not.
          </p>
        </article>
      </section>

      <section className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">
          Why a skeleton for something instant?
        </h2>
        <p className="mt-2 text-sm text-muted">
          The skeleton is not waiting for the clock. It is the part of the HTML
          that has not been sent yet.
        </p>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-muted">
          <li>The server sends the page shell immediately: nav, headings, and the skeleton.</li>
          <li>
            It then runs the deferred part and appends that HTML to the{" "}
            <em>same</em> response.
          </li>
          <li>The browser swaps the skeleton for the value as the chunk arrives.</li>
        </ol>
        <p className="mt-3 text-sm text-muted">
          Nothing is being fetched by the browser, and the client is not involved —
          it is one response, delivered in pieces. That is worth the complexity
          because the shell is built once and reused for everyone. Read the clock
          <em> before</em> the shell instead, and the whole route would have to be
          rendered from scratch on every visit.
        </p>
        <p className="mt-3 rounded-lg bg-primary/10 px-3 py-2 text-xs text-foreground">
          This page adds a deliberate 0.7 s pause inside the deferred part, because
          a clock read takes about a millisecond. Without it the skeleton would be
          a single frame and the streaming would be invisible. Everything else on
          the page is real.
        </p>
      </section>

      <section className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">Try it</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-muted">
          <li>
            Refresh this page a few times. The <strong className="text-foreground">right</strong>{" "}
            card changes every time; the left one never does.
          </li>
          <li>
            Watch the right card while it loads: the headings appear at once, then
            the skeleton holds for a beat, then the value lands. That beat is the
            server still talking — not the browser waiting on anything.
          </li>
          <li>
            Delete the artificial pause in{" "}
            <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">getRequestStamp</code>{" "}
            and reload: the skeleton becomes a flash, because the work really is
            that fast.
          </li>
          <li>
            Then open{" "}
            <Link href="/rendering/isr" className="font-medium text-primary hover:underline">
              /rendering/isr
            </Link>{" "}
            — same frozen-vs-fresh idea, but the fresh side comes from a timer
            instead of a request.
          </li>
        </ol>
      </section>

      {/* ── How it works ───────────────────────────────────────────────── */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-foreground">How it works</h2>
        <p className="text-sm text-muted">
          Both cards render on the server. The only difference is which side of the
          line they are on.
        </p>

        <pre className="overflow-x-auto rounded-xl border border-border bg-card p-4 text-xs leading-relaxed text-foreground">
          <code>{`// frozen: everyone shares one value
async function getBuildStamp() {
  "use cache";
  cacheLife("max");
  return new Date().toISOString();      // legal here
}

// fresh: one value per request
async function getRequestStamp() {
  await io();                           // prerendering stops here
  return new Date().toISOString();      // never runs at build time
}`}</code>
        </pre>

        <p className="text-sm text-muted">
          <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">io</code>{" "}
          comes from{" "}
          <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">next/cache</code>{" "}
          and returns a promise, so it is always awaited. The name is
          &quot;input/output&quot;: reading the clock is treated as touching the
          outside world, the same category as a database query.
        </p>

        <div className="rounded-xl border border-border bg-card p-4 text-sm text-muted">
          <p className="font-medium text-foreground">Why the boundary is not optional</p>
          <p className="mt-2">
            The shell ships without this value, so something has to occupy that
            space while it is computed — that is the{" "}
            <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">&lt;Suspense&gt;</code>{" "}
            fallback above. Remove the boundary and the route cannot be
            prerendered at all.
          </p>
        </div>
      </section>

      {/* ── What it prevents ───────────────────────────────────────────── */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-foreground">What happens without it</h2>
        <p className="text-sm text-muted">
          Delete the{" "}
          <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">await io()</code>{" "}
          line and <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">npm run build</code>{" "}
          stops with:
        </p>
        <pre className="overflow-x-auto rounded-xl border border-border bg-card p-4 text-xs leading-relaxed text-foreground">
          <code>{`Error: Route "/rendering/io": Next.js encountered the unstable value
\`new Date()\` while prerendering.

This value can change between renders, so it must be either
prerendered or computed later.`}</code>
        </pre>
        <p className="text-sm text-muted">
          That message is Next asking a question the framework cannot answer for
          you: <em>print this once, or compute it every time?</em>{" "}
          <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">&quot;use cache&quot;</code>{" "}
          answers &quot;print once&quot;;{" "}
          <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">io()</code>{" "}
          answers &quot;compute every time&quot;.
        </p>
      </section>

      {/* ── Which tool ─────────────────────────────────────────────────── */}
      <section className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">
                You want…
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Use
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Where the value comes from
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-muted">
            <tr>
              <td className="px-4 py-3 text-foreground">One value for everyone</td>
              <td className="px-4 py-3 font-mono text-xs">&quot;use cache&quot;</td>
              <td className="px-4 py-3">The build (or the last regeneration)</td>
            </tr>
            <tr>
              <td className="px-4 py-3 text-foreground">A fresh value per request</td>
              <td className="px-4 py-3 font-mono text-xs">await io()</td>
              <td className="px-4 py-3">The server, when the request arrives</td>
            </tr>
            <tr>
              <td className="px-4 py-3 text-foreground">A live value in the browser</td>
              <td className="px-4 py-3 font-mono text-xs">useSyncExternalStore</td>
              <td className="px-4 py-3">The user&apos;s device, after hydration</td>
            </tr>
          </tbody>
        </table>
      </section>

      <p className="text-sm text-muted">
        The third row is what{" "}
        <Link href="/rendering/isr" className="font-medium text-primary hover:underline">
          /rendering/isr
        </Link>{" "}
        uses for its ticking clock — and what{" "}
        <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">components/TimeStamp.tsx</code>{" "}
        uses on the home page.
      </p>
    </div>
  );
}
