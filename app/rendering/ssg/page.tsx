import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { cacheLife } from "next/cache";

export const metadata: Metadata = {
  title: "Static Site Generation",
  description:
    "A route prerendered once at build time and served from cache until the next deploy.",
};

interface Product {
  id: number;
  title: string;
  price: number;
  image: string;
}

// Everything this page shows comes from ONE cache scope with a very long
// lifetime. `"max"` is stale 5 min / revalidate 30 days / expire 1 year, so the
// time-based part is effectively irrelevant here — what you are looking at was
// produced during `next build`.
//
// The clock read is legal *inside* a `use cache` scope during prerendering, and
// illegal in the page's render body (see "Gotchas" below).
async function getBuildSnapshot() {
  "use cache";
  cacheLife("max");

  const res = await fetch("https://fakestoreapi.com/products?limit=4");

  if (!res.ok) {
    throw new Error("Failed to fetch products");
  }

  return {
    // Captured when the cache entry was filled — i.e. at build time.
    builtAt: `${new Date().toISOString().slice(11, 19)} UTC`,
    products: (await res.json()) as Product[],
  };
}

export default async function SsgPage() {
  const { builtAt, products } = await getBuildSnapshot();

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
          <Link href="/rendering/isr" className="text-muted hover:text-primary">
            Compare with ISR
          </Link>
        </nav>

        <h1 className="page-heading">Static Site Generation</h1>
        <p className="mt-2 max-w-2xl text-muted">
          The HTML for this route was produced once, during <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">next build</code>,
          and every visitor gets exactly that HTML from cache. Nothing here is
          recalculated per request. The timestamp below is the proof: refresh as
          often as you like and it will not move.
        </p>
      </header>

      {/* ── The demo ───────────────────────────────────────────────────── */}
      <section className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-muted">Generated at</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-foreground">
              {builtAt}
            </p>
          </div>
          <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            ○ Static
          </span>
        </div>

        <dl className="mt-6 grid gap-3 border-t border-border pt-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-muted">Prerendered</dt>
            <dd className="mt-0.5 font-medium text-foreground">At build time</dd>
          </div>
          <div>
            <dt className="text-muted">Revalidates</dt>
            <dd className="mt-0.5 font-medium text-foreground">
              Every 30 days <span className="font-normal text-muted">(irrelevant in practice)</span>
            </dd>
          </div>
          <div>
            <dt className="text-muted">Changes when</dt>
            <dd className="mt-0.5 font-medium text-foreground">You deploy</dd>
          </div>
        </dl>

        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {products.map((product) => (
            <li
              key={product.id}
              className="flex items-center gap-3 rounded-lg border border-border bg-background p-3"
            >
              <span className="relative block size-12 shrink-0">
                <Image
                  src={product.image}
                  alt=""
                  fill
                  sizes="48px"
                  className="object-contain"
                />
              </span>
              <span className="min-w-0">
                <span className="line-clamp-1 block text-sm text-foreground">
                  {product.title}
                </span>
                <span className="text-sm font-semibold text-foreground">
                  ${product.price.toFixed(2)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* ── How it works ───────────────────────────────────────────────── */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-foreground">How it works</h2>
        <p className="text-sm text-muted">
          In Next 16 there is no <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">export const dynamic = &quot;force-static&quot;</code>{" "}
          and no <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">revalidate</code>{" "}
          segment config. A route is static when nothing in it needs the request,
          and its data is cached with{" "}
          <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">&quot;use cache&quot;</code>.
        </p>

        <pre className="overflow-x-auto rounded-xl border border-border bg-card p-4 text-xs leading-relaxed text-foreground">
          <code>{`async function getBuildSnapshot() {
  "use cache";          // make the output stable
  cacheLife("max");     // 30-day revalidate, 1-year expire

  const res = await fetch("https://fakestoreapi.com/products?limit=4");
  return {
    builtAt: new Date().toISOString(),   // captured during the build
    products: await res.json(),
  };
}`}</code>
        </pre>

        <div className="rounded-xl border border-border bg-card p-4 text-sm text-muted">
          <p className="font-medium text-foreground">Why this is genuinely static</p>
          <p className="mt-2">
            A cache entry&apos;s key includes the <strong className="text-foreground">build id</strong>.
            A new deployment therefore cannot read the old entry — it fills a fresh
            one. That is exactly the SSG contract: content changes when you ship,
            not while the server runs. <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">cacheLife(&quot;max&quot;)</code>{" "}
            just makes the time-based revalidation long enough to stay out of the way.
          </p>
        </div>
      </section>

      {/* ── Try it ─────────────────────────────────────────────────────── */}
      <section className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">Try it</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-muted">
          <li>Refresh this page several times. <strong className="text-foreground">Generated at</strong> never changes.</li>
          <li>
            Run <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">npm run build</code> and{" "}
            <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">npm start</code>, then reload. It moves — a deploy is the
            only thing that regenerates it.
          </li>
          <li>
            Delete the <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">cacheLife(&quot;max&quot;)</code> line and rebuild. The
            route table grows a <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">15m</code>{" "}
            under <em>Revalidate</em>, because the implicit <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">default</code>{" "}
            profile revalidates every 15 minutes. That&apos;s the{" "}
            <Link href="/rendering/isr" className="font-medium text-primary hover:underline">ISR</Link> side of the line, and
            it is the whole difference.
          </li>
        </ol>
      </section>

      {/* ── Best practices ─────────────────────────────────────────────── */}
      <section className="grid gap-4 md:grid-cols-2">
        <article className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-semibold text-foreground">Best practices</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>Cache the <em>data</em>, not just the markup — one <code className="text-foreground">&quot;use cache&quot;</code> function is enough.</li>
            <li>Keep request-time APIs out of the shell, or wrap them in <code className="text-foreground">&lt;Suspense&gt;</code> so they become holes.</li>
            <li>For dynamic URLs, add <code className="text-foreground">generateStaticParams</code> so they are prerendered too.</li>
            <li>Verify in the route table: a static route prints <code className="text-foreground">○</code>.</li>
            <li>Serve static routes from a CDN — they cost nothing per request.</li>
          </ul>
        </article>

        <article className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-semibold text-foreground">Gotchas</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>
              <code className="text-foreground">export const dynamic = &quot;force-static&quot;</code> is removed under Cache Components — there is no
              escape hatch to add back.
            </li>
            <li>
              Reading <code className="text-foreground">searchParams</code> inside a{" "}
              <code className="text-foreground">&lt;Suspense&gt;</code> boundary
              makes it a dynamic hole; outside one it stops the route from being
              prerendered — the dev overlay reports it as{" "}
              <code className="text-foreground">blocking-prerender-dynamic</code>.
            </li>
            <li>
              <code className="text-foreground">new Date()</code> outside a cache
              scope aborts the build during prerender. Three escapes: capture it in
              a <code className="text-foreground">&quot;use cache&quot;</code>{" "}
              scope, defer it with{" "}
              <code className="text-foreground">await io()</code> (or{" "}
              <code className="text-foreground">connection()</code>) inside a
              boundary, or — in a Client Component — read it after hydration
              (<code className="text-foreground">useSyncExternalStore</code> or an
              effect), never during render.
            </li>
            <li>
              A <em>client</em> clock is fine; a <em>server-rendered</em> one is not.
              A Client Component&apos;s render still runs on the server during
              prerender, so moving the code to the client alone does not fix it.
            </li>
          </ul>
        </article>
      </section>

      {/* ── Optional guard ─────────────────────────────────────────────── */}
      <section className="rounded-xl border border-border bg-card p-5 text-sm text-muted">
        <h2 className="font-semibold text-foreground">Optional guard</h2>
        <p className="mt-2">
          When a route must never drift into dynamic rendering, make the build
          enforce it. This is a Cache Components feature; if someone later adds a
          request-time read, the build fails instead of quietly getting slower.
        </p>
        <pre className="mt-3 overflow-x-auto rounded-lg border border-border bg-background p-3 text-xs text-foreground">
          <code>{`export const ensureStatic = "navigation";`}</code>
        </pre>
        <p className="mt-2">
          Not enabled on this page on purpose — it is a build-time assertion, and
          this page has not been run through a build yet.
        </p>
      </section>
    </div>
  );
}
