import type { Metadata } from "next";
import Link from "next/link";
import { cacheLife } from "next/cache";
import ClientClock from "./ClientClock";

export const metadata: Metadata = {
  title: "Incremental Static Regeneration",
  description:
    "A prerendered route with a lifetime: it serves stale HTML once, then regenerates in the background.",
};

interface Product {
  id: number;
  title: string;
  price: number;
}

// The demo window is deliberately short so you can watch it happen. Everything
// else about this function is the same as the SSG page — only `cacheLife` differs.
async function getRegeneratingSnapshot() {
  "use cache";

  // revalidate: 10s  → after 10s the next request serves stale and rebuilds in the background
  // expire: 1h      → must be longer than `revalidate`; also has to be ≥ 5 min or the
  //                    content is excluded from prerenders and becomes a dynamic hole
  // stale: 5 min    → client-side navigation cache only; below 30s it would be
  //                    excluded from prerenders for the same reason
  cacheLife({ stale: 300, revalidate: 10, expire: 3600 });

  const res = await fetch("https://fakestoreapi.com/products?limit=3");

  if (!res.ok) {
    throw new Error("Failed to fetch products");
  }

  return {
    // Re-captured every time the entry is regenerated — this is the visible signal.
    generatedAt: `${new Date().toISOString().slice(11, 19)} UTC`,
    products: (await res.json()) as Product[],
  };
}

export default async function IsrPage() {
  const { generatedAt, products } = await getRegeneratingSnapshot();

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
            Compare with SSG
          </Link>
        </nav>

        <h1 className="page-heading">Incremental Static Regeneration</h1>
        <p className="mt-2 max-w-2xl text-muted">
          This page is prerendered like the static one, but its cache entry has a
          lifetime. Ten seconds after it is generated, the next request gets the{" "}
          <strong className="text-foreground">stale</strong> copy while Next
          rebuilds it in the background — so the request after that shows the new
          content. That is stale-while-revalidate, and the two clocks below let you
          watch it.
        </p>
      </header>

      {/* ── The demo ───────────────────────────────────────────────────── */}
      <section className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <p className="text-sm font-medium text-muted">
              Generated at{" "}
              <span className="font-normal">(server, cached)</span>
            </p>
            <p className="mt-1 font-mono text-lg font-semibold text-foreground">
              {generatedAt}
            </p>
          </div>
          <div>
            <p className="text-sm font-medium text-muted">
              Your clock{" "}
              <span className="font-normal">(browser, live)</span>
            </p>
            <p className="mt-1">
              <ClientClock />
            </p>
          </div>
        </div>

        <ul className="mt-6 divide-y divide-border border-t border-border text-sm">
          {products.map((product) => (
            <li key={product.id} className="flex items-center justify-between gap-4 py-2.5">
              <span className="line-clamp-1 text-foreground">{product.title}</span>
              <span className="shrink-0 font-semibold text-foreground">
                ${product.price.toFixed(2)}
              </span>
            </li>
          ))}
        </ul>

        <p className="mt-4 rounded-lg bg-primary/10 px-3 py-2 text-xs text-foreground">
          The Fake Store API&apos;s data never changes, so{" "}
          <strong>Generated at</strong> is the signal to watch.
        </p>
      </section>

      {/* ── Observe it ─────────────────────────────────────────────────── */}
      <section className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">Watch it regenerate</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-muted">
          <li>
            Note <strong className="text-foreground">Generated at</strong> and start watching the live
            clock.
          </li>
          <li>Wait at least 10 seconds so the entry becomes stale.</li>
          <li>
            <strong className="text-foreground">Reload once.</strong> You still see the old
            time — that is the stale copy, served instantly while the rebuild
            starts in the background. This is not a bug; it is the point of the
            strategy.
          </li>
          <li>
            <strong className="text-foreground">Reload again.</strong> The time jumps forward: the
            background rebuild finished and wrote a new cache entry.
          </li>
        </ol>
        <p className="mt-4 text-xs text-muted">
          In <code className="rounded bg-border px-1.5 py-0.5 text-foreground">next dev</code> this is
          unreliable — hot reload invalidates cache entries. Test it with{" "}
          <code className="rounded bg-border px-1.5 py-0.5 text-foreground">npm run build &amp;&amp; npm start</code>.
        </p>
      </section>

      {/* ── How it works ───────────────────────────────────────────────── */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-foreground">How it works</h2>
        <p className="text-sm text-muted">
          Under Cache Components there is no{" "}
          <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">export const revalidate = 10</code>.
          ISR is the same <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">&quot;use cache&quot;</code>{" "}
          scope as the static page, with a shorter lifetime.
        </p>

        <pre className="overflow-x-auto rounded-xl border border-border bg-card p-4 text-xs leading-relaxed text-foreground">
          <code>{`async function getRegeneratingSnapshot() {
  "use cache";
  cacheLife({ stale: 300, revalidate: 10, expire: 3600 });

  const res = await fetch("https://fakestoreapi.com/products?limit=3");
  return {
    generatedAt: new Date().toISOString(),   // new value on every regeneration
    products: await res.json(),
  };
}`}</code>
        </pre>

        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border text-muted">
              <tr>
                <th className="px-4 py-2 font-medium">Property</th>
                <th className="px-4 py-2 font-medium">Here</th>
                <th className="px-4 py-2 font-medium">What it controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-muted">
              <tr>
                <td className="px-4 py-2 font-mono text-foreground">revalidate</td>
                <td className="px-4 py-2 text-foreground">10s</td>
                <td className="px-4 py-2">How often the server rebuilds in the background.</td>
              </tr>
              <tr>
                <td className="px-4 py-2 font-mono text-foreground">expire</td>
                <td className="px-4 py-2 text-foreground">1h</td>
                <td className="px-4 py-2">
                  Hard stop — after this with no traffic the next request waits for
                  fresh content. Must be longer than <code className="text-foreground">revalidate</code>.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2 font-mono text-foreground">stale</td>
                <td className="px-4 py-2 text-foreground">5 min</td>
                <td className="px-4 py-2">
                  Client-side navigation cache only (it sends{" "}
                  <code className="text-foreground">x-nextjs-stale-time</code>). A full reload always
                  asks the server.
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 text-sm text-muted">
          <p className="font-medium text-foreground">The thresholds that surprise people</p>
          <p className="mt-2">
            A cache lifetime that is <em>too short</em> stops being prerenderable:{" "}
            <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">revalidate: 0</code>,{" "}
            <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">expire &lt; 5 min</code>, or{" "}
            <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">stale &lt; 30s</code> turns the
            content into a dynamic hole resolved at request time. A{" "}
            <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">stale</code> between 30s and 5min
            is prerendered but excluded from the App Shell. That is why{" "}
            <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">expire</code> is an hour here
            rather than 30 seconds.
          </p>
        </div>
      </section>

      {/* ── Best practices / gotchas ───────────────────────────────────── */}
      <section className="grid gap-4 md:grid-cols-2">
        <article className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-semibold text-foreground">Best practices</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>Pick the lifetime from how often the <em>data</em> changes, not from how fast you want to see it change.</li>
            <li>Prefer a preset (<code className="text-foreground">&quot;minutes&quot;</code>, <code className="text-foreground">&quot;hours&quot;</code>) when it fits — it says more than a number.</li>
            <li>Add <code className="text-foreground">cacheTag</code> as well, so a mutation can invalidate immediately instead of waiting for the timer.</li>
            <li>Use <code className="text-foreground">updateTag</code> / <code className="text-foreground">revalidateTag</code> for “I just changed this” and <code className="text-foreground">cacheLife</code> for “this ages on its own”.</li>
            <li>Accept one stale response after expiry; that trade is what makes the route cheap and fast.</li>
          </ul>
        </article>

        <article className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-semibold text-foreground">Gotchas</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><code className="text-foreground">export const revalidate = 10</code> is gone in Next 16.</li>
            <li><code className="text-foreground">revalidate: 0</code> does not mean “rebuild every request” — it means “never cache”, i.e. fully dynamic.</li>
            <li>With several cache scopes on one route, the build table reports the <em>tightest</em> lifetime.</li>
            <li>In-memory cache entries are per server instance; multiple instances each keep their own copy unless you use <code className="text-foreground">use cache: remote</code> or a shared <code className="text-foreground">cacheHandlers</code> entry.</li>
            <li>Dev mode is not a valid test bed for this behaviour.</li>
          </ul>
        </article>
      </section>

      <p className="text-sm text-muted">
        Time-based regeneration is only half of ISR. For “invalidate the moment I
        write”, see the tagged example at{" "}
        <Link href="/revalidation/production" className="font-medium text-primary hover:underline">
          /revalidation/production
        </Link>
        .
      </p>
    </div>
  );
}
