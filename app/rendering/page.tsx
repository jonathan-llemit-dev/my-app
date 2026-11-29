import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Rendering concepts",
  description:
    "How Next.js 16 decides what to prerender, stream, and render per request — with isolated demos.",
};

const demos = [
  {
    href: "/rendering/ssg",
    title: "Static Site Generation",
    badge: "○ Static",
    summary:
      "Long-lived cache: prerendered at build, rebuilt only when the cache expires (30 days) or you deploy. A deploy changes the build id and therefore the cache key.",
    code: 'cacheLife("max")',
  },
  {
    href: "/rendering/isr",
    title: "Incremental Static Regeneration",
    badge: "○ Static + timer",
    summary:
      "Prerendered at build, then rebuilt in the background on a timer. The first request after expiry gets the stale copy; the next gets the new one.",
    code: "cacheLife({ revalidate: 10 })",
  },
  {
    href: "/rendering/io",
    title: "Request-time values",
    badge: "◐ Partial",
    summary:
      "A value computed when the visitor arrives instead of at build time. await io() marks the line; the shell ships a fallback in its place.",
    code: "await io()",
  },
  {
    href: "/rendering/catalog/1",
    title: "Prebuild some, upgrade the rest",
    badge: "◐ + ISR",
    summary:
      "generateStaticParams builds the URLs you name. Every other URL gets an instant frame and is built on first visit, then cached. Watch for the skeleton.",
    code: "generateStaticParams()",
  },
  {
    href: "/products/1",
    title: "Partial Prerendering (PPR)",
    badge: "◐ Partial",
    summary:
      "The default model: a static shell is prerendered, request-time work streams into Suspense holes per request. Fast details first, slow recommendations 3s later.",
    code: "<Suspense>",
  },
  {
    href: "/",
    title: "Client Components (islands)",
    badge: "Hydrated",
    summary:
      "Server-rendered HTML first, then hydrated in the browser. Only the interactive islands ship JS — and their render still runs on the server during prerender, which is why a clock needs a server snapshot rather than a plain new Date().",
    code: '"use client"',
  },
  {
    href: "/api/students",
    title: "Route handler: request-dependent",
    badge: "ƒ Dynamic",
    summary:
      "Reads request.nextUrl.searchParams, so it renders on demand for every request. Contrast with /api/subjects, which is ○.",
    code: "request.nextUrl",
  },
  {
    href: "/revalidation/production",
    title: "On-demand revalidation",
    badge: "Tagged",
    summary:
      "cacheTag + updateTag: a mutation expires exactly the data it changed instead of waiting for a timer.",
    code: "updateTag(tag)",
  },
];

const outcomes = [
  {
    symbol: "○",
    name: "Static",
    desc: "Complete HTML prerendered ahead of the request. Served from cache until the lifetime expires or the build id changes.",
  },
  {
    symbol: "◐",
    name: "Partial Prerender",
    desc: "Static shell prerendered; request-time work streams into Suspense / loading.tsx holes per request. Most routes take this shape as soon as they have any request-time work.",
  },
  {
    symbol: "ƒ",
    name: "Dynamic",
    desc: "Rendered on demand with no reusable shell. In this app that is a route handler which reads the request, e.g. /api/students.",
  },
  {
    symbol: "Browser",
    name: "Client",
    desc: "Server-rendered first HTML, then hydrated. Interactive state and browser-only values live here.",
  },
];

export default function RenderingPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header>
        <h1 className="page-heading">Rendering concepts</h1>
        <p className="mt-2 max-w-2xl text-muted">
          A page is no longer static or dynamic from top to bottom. Most of it can
          be built once and reused; the parts that need to know <em>who</em> is
          asking are filled in when the request arrives. Three things decide what
          happens to each part:
        </p>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-muted">
          <li>
            <strong className="text-foreground">Does it need the request?</strong>{" "}
            The signed-in user, a cookie, or a value from the URL.
          </li>
          <li>
            <strong className="text-foreground">
              How long may a saved copy be reused?
            </strong>{" "}
            Ten seconds, an hour, or until you deploy.
          </li>
          <li>
            <strong className="text-foreground">
              What does the user see while the slow part loads?
            </strong>{" "}
            A{" "}
            <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">
              &lt;Suspense&gt;
            </code>{" "}
            fallback, or a{" "}
            <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">
              loading.tsx
            </code>{" "}
            skeleton.
          </li>
        </ol>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          The old model was a per-page switch: this route is static, that one is
          dynamic. Now a page can be delivered from cache while one small part —
          the cart count, the signed-in email — arrives a moment later. Think of a
          pre-printed letter with a blank left for each recipient: the letter is
          printed once, only the blank changes.
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2">
        {demos.map((demo) => (
          <Link
            key={demo.href}
            href={demo.href}
            className="group rounded-xl border border-border bg-card p-5 shadow-sm transition-colors hover:border-primary/60"
          >
            <span className="mb-3 inline-block rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
              {demo.badge}
            </span>
            <h2 className="text-lg font-semibold text-foreground group-hover:text-primary">
              {demo.title}
            </h2>
            <p className="mt-2 text-sm text-muted">{demo.summary}</p>
            <code className="mt-4 block break-words rounded bg-border px-3 py-2 text-xs text-foreground">
              {demo.code}
            </code>
          </Link>
        ))}
      </section>

      <section className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Symbol</th>
              <th scope="col" className="px-4 py-3 font-medium">Outcome</th>
              <th scope="col" className="px-4 py-3 font-medium">What happens</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-muted">
            {outcomes.map((o) => (
              <tr key={o.symbol}>
                <td className="px-4 py-3 font-mono text-foreground">{o.symbol}</td>
                <td className="px-4 py-3 text-foreground">{o.name}</td>
                <td className="px-4 py-3">{o.desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Axis</th>
              <th scope="col" className="px-4 py-3 font-medium">
                Long-lived (SSG)
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Time-based (ISR)
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                On-demand
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-muted">
            <tr>
              <td className="px-4 py-3 text-foreground">Lifetime</td>
              <td className="px-4 py-3 font-mono text-xs">cacheLife(&quot;max&quot;)</td>
              <td className="px-4 py-3 font-mono text-xs">
                cacheLife({`{ revalidate: 10 }`})
              </td>
              <td className="px-4 py-3 font-mono text-xs">cacheTag + updateTag</td>
            </tr>
            <tr>
              <td className="px-4 py-3 text-foreground">Build symbol</td>
              <td className="px-4 py-3">○</td>
              <td className="px-4 py-3">○</td>
              <td className="px-4 py-3">○</td>
            </tr>
            <tr>
              <td className="px-4 py-3 text-foreground">Revalidate / Expire</td>
              <td className="px-4 py-3">30d / 1y</td>
              <td className="px-4 py-3">10s / 1h</td>
              <td className="px-4 py-3">profile-dependent</td>
            </tr>
            <tr>
              <td className="px-4 py-3 text-foreground">Rebuild trigger</td>
              <td className="px-4 py-3">deploy, or 30-day revalidate</td>
              <td className="px-4 py-3">timer (stale-while-revalidate)</td>
              <td className="px-4 py-3">mutation, then re-render</td>
            </tr>
            <tr>
              <td className="px-4 py-3 text-foreground">Request APIs</td>
              <td className="px-4 py-3">none</td>
              <td className="px-4 py-3">none inside the cache scope</td>
              <td className="px-4 py-3">read outside, passed as args</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-foreground">
          Reading the build output
        </h2>
        <p className="text-sm text-muted">
          Run{" "}
          <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">
            npm run build
          </code>{" "}
          and check the route table. A route you expected to be static and is
          not tells you exactly where an uncached read or a too-short lifetime
          leaked in.
        </p>
        <ul className="space-y-2 text-sm text-muted">
          <li>
            <code className="font-mono text-foreground">○</code> — fully
            prerendered, served from cache.
          </li>
          <li>
            <code className="font-mono text-foreground">◐</code> — static shell +
            dynamic holes streamed per request (PPR).
          </li>
          <li>
            <code className="font-mono text-foreground">ƒ</code> — rendered on
            demand (route handler, or blocking route with no boundary).
          </li>
          <li>
            The{" "}
            <code className="font-mono text-foreground">Revalidate</code> /{" "}
            <code className="font-mono text-foreground">Expire</code> columns come
            from{" "}
            <code className="font-mono text-foreground">use cache</code>{" "}
            profiles. A route with no cache scope reports no columns.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-foreground">
          Topics still worth exploring
        </h2>
        <ul className="space-y-2 text-sm text-muted">
          <li>
            <strong className="text-foreground">Partial prerendering / App Shell</strong>{" "}
            — the default model for every App Router page; see{" "}
            <Link href="/products/1" className="font-medium text-primary hover:underline">
              /products/[id]
            </Link>
            .
          </li>
          <li>
            <strong className="text-foreground">Streaming boundaries</strong> —{" "}
            <code className="font-mono text-foreground">loading.tsx</code> vs inline{" "}
            <code className="font-mono text-foreground">&lt;Suspense&gt;</code>; compare{" "}
            <Link href="/products/1" className="font-medium text-primary hover:underline">
              /products/1
            </Link>{" "}
            and{" "}
            <Link href="/products-loading/1" className="font-medium text-primary hover:underline">
              /products-loading/1
            </Link>
            .
          </li>
          <li>
            <strong className="text-foreground">Client-side rendering</strong> —{" "}
            <code className="font-mono text-foreground">&quot;use client&quot;</code>{" "}
            components hydrate after the first HTML; see{" "}
            <Link href="/" className="font-medium text-primary hover:underline">
              /
            </Link>{" "}
            (<code className="font-mono text-foreground">TimeStamp</code>,{" "}
            <code className="font-mono text-foreground">Counter</code>).
          </li>
          <li>
            <strong className="text-foreground">Route handlers</strong> —{" "}
            <Link href="/api/subjects" className="font-medium text-primary hover:underline">
              /api/subjects
            </Link>{" "}
            is ○ (no request input);{" "}
            <Link href="/api/students" className="font-medium text-primary hover:underline">
              /api/students
            </Link>{" "}
            is ƒ (reads{" "}
            <code className="font-mono text-foreground">searchParams</code>).
          </li>
          <li>
            <strong className="text-foreground">On-demand revalidation</strong> —{" "}
            <code className="font-mono text-foreground">cacheTag</code> +{" "}
            <code className="font-mono text-foreground">updateTag</code>; see{" "}
            <Link
              href="/revalidation/production"
              className="font-medium text-primary hover:underline"
            >
              /revalidation/production
            </Link>
            .
          </li>
          <li>
            <strong className="text-foreground">
              io() vs connection(), and use(io())
            </strong>{" "}
            —{" "}
            <Link href="/rendering/io" className="font-medium text-primary hover:underline">
              /rendering/io
            </Link>{" "}
            covers{" "}
            <code className="font-mono text-foreground">await io()</code>. On a
            normal request both produce the same per-request value; they differ in
            where they are <em>allowed</em>:{" "}
            <code className="font-mono text-foreground">connection()</code> throws
            inside a{" "}
            <code className="font-mono text-foreground">&quot;use cache&quot;</code>{" "}
            scope and inside{" "}
            <code className="font-mono text-foreground">generateStaticParams</code>,
            where{" "}
            <code className="font-mono text-foreground">io()</code> simply resolves.
            Still open:{" "}
            <code className="font-mono text-foreground">use(io())</code> inside a
            Client Component.
          </li>
          <li>
            <strong className="text-foreground">Per-session / distributed caches</strong>{" "}
            —{" "}
            <code className="font-mono text-foreground">use cache: private</code>{" "}
            and{" "}
            <code className="font-mono text-foreground">use cache: remote</code>.
            Not yet demonstrated.
          </li>
        </ul>
      </section>

      <p className="text-sm text-muted">
        The SSG and ISR demos are both prerendered at build. Open them in two tabs
        and watch one timestamp stay frozen while the other eventually moves —
        that difference is the whole topic.
      </p>
    </div>
  );
}
