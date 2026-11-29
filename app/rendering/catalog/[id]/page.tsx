import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { cacheLife } from "next/cache";

export const metadata: Metadata = {
  title: "generateStaticParams + upgrade",
  description:
    "Prerender a few known URLs at build; serve everyone else an instant shell and upgrade them on first visit.",
};

// The URLs we choose to build ahead of time. Everything NOT in this list still
// works — it just gets built the first time somebody asks for it, then cached.
const PREBUILT_IDS = ["1", "2", "3"];

// Called once during `next build`. Keep it cheap: this is a list, not a query.
// (It can be async if the list really must come from somewhere.)
export function generateStaticParams() {
  return PREBUILT_IDS.map((id) => ({ id }));
}

interface Entry {
  id: number;
  title: string;
  price: number;
  description: string;
  image: string;
  firstRenderedAt: string;
}

// One cache scope per id. The timestamp is captured the first time this entry
// is produced — at build for a prebuilt id, on first visit for the others.
async function getEntry(id: string): Promise<Entry | null> {
  "use cache";
  cacheLife("max");

  // Artificial, and deliberately INSIDE the cache scope.
  //
  // The pause belongs to *producing the data*, not to rendering the page — so it
  // is paid exactly once per entry: during `next build` for /1–/3, on the first
  // visit for /7, and never again on a cache hit. Putting it in the component
  // instead would re-pay it whenever the route re-rendered for any reason (an
  // evicted route entry, a restart, dev mode) even though the data was cached.
  await new Promise((resolve) => setTimeout(resolve, 700));

  const res = await fetch(`https://fakestoreapi.com/products/${id}`);

  if (!res.ok) {
    throw new Error(`Failed to fetch product ${id}`);
  }

  // The Fake Store API answers unknown ids with an empty body instead of a 404.
  const body = await res.text();
  if (!body) return null;

  const product = JSON.parse(body) as Omit<Entry, "firstRenderedAt">;

  return {
    id: product.id,
    title: product.title,
    price: product.price,
    description: product.description,
    image: product.image,
    firstRenderedAt: new Date().toISOString().slice(11, 19),
  };
}

// The Fake Store API has 20 products. In a real app this bound is a database
// lookup or an allow-list — the important part is that junk is rejected BEFORE
// anything is cached. Without a bound, every URL a bot invents becomes a stored
// page, and that is how an "infinite" page space turns into an unbounded cache.
const MAX_PRODUCT_ID = 20;

function isPlausibleId(id: string) {
  return /^\d+$/.test(id) && Number(id) >= 1 && Number(id) <= MAX_PRODUCT_ID;
}

// Everything that depends on the URL lives here, inside the boundary, and
// `params` is awaited HERE rather than in the page. That is the rule this whole
// pattern rests on: awaiting it above the boundary would tie the page shell to
// one specific URL, and then there would be nothing left to serve instantly.
async function EntryDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const isPrebuilt = PREBUILT_IDS.includes(id);

  if (!isPlausibleId(id)) notFound();

  const entry = await getEntry(id);

  // Not every unknown id is a real product. "Not prebuilt" and "does not exist"
  // are different things, so this check still has to run at request time.
  if (!entry) notFound();

  return (
    <article className="rounded-xl border border-border bg-card p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span
          className={`rounded-full px-3 py-1 text-xs font-medium ${
            isPrebuilt
              ? "bg-primary/10 text-primary"
              : "bg-accent/10 text-accent-fg"
          }`}
        >
          {isPrebuilt
            ? "Built during next build"
            : "Built on first visit, then cached"}
        </span>
        <span className="text-xs text-muted">
          First rendered at{" "}
          <span className="font-mono text-foreground">{entry.firstRenderedAt} UTC</span>
        </span>
      </div>

      <div className="mt-4 flex flex-col gap-4 sm:flex-row">
        <div className="relative mx-auto h-40 w-full shrink-0 sm:w-40">
          <Image
            src={entry.image}
            alt=""
            fill
            sizes="160px"
            className="object-contain"
          />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">
            Product #{entry.id}
          </p>
          <h2 className="mt-1 text-xl font-semibold text-foreground">
            {entry.title}
          </h2>
          <p className="mt-1 text-sm text-muted line-clamp-3">{entry.description}</p>
          <p className="mt-3 text-2xl font-bold text-foreground">
            ${entry.price.toFixed(2)}
          </p>
        </div>
      </div>
    </article>
  );
}

// Matches the real card's height so the page does not jump when it fills in.
function EntrySkeleton() {
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="animate-pulse rounded-xl border border-border bg-card p-6 shadow-sm"
    >
      <span className="sr-only">Building this page for the first time…</span>
      <div className="h-6 w-48 rounded-full bg-border" />
      <div className="mt-4 flex flex-col gap-4 sm:flex-row">
        <div className="mx-auto h-40 w-full rounded bg-border sm:w-40" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="h-4 w-24 rounded bg-border" />
          <div className="h-6 w-3/4 rounded bg-border" />
          <div className="h-4 w-full rounded bg-border" />
          <div className="h-4 w-5/6 rounded bg-border" />
          <div className="h-8 w-24 rounded bg-border" />
        </div>
      </div>
    </div>
  );
}

export default function CatalogEntryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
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
            ISR
          </Link>
        </nav>

        <h1 className="page-heading">Prerender some, upgrade the rest</h1>
        <p className="mt-2 max-w-2xl text-muted">
          You do not have to choose between &quot;build every URL&quot; and
          &quot;build none&quot;. Name the URLs that are worth building with{" "}
          <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">
            generateStaticParams</code>
          ; every other URL still gets an instant page frame and is built — then
          cached — the first time someone opens it.
        </p>
      </header>

      {/* ── Pick a URL ─────────────────────────────────────────────────── */}
      <section className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <h2 className="text-sm font-semibold text-foreground">
          Visit one of each
        </h2>
        <dl className="mt-3 grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-muted">
              Built during next build
            </dt>
            <dd className="mt-2 flex flex-wrap gap-2">
              {PREBUILT_IDS.map((id) => (
                <Link
                  key={id}
                  href={`/rendering/catalog/${id}`}
                  className="rounded-md border border-border bg-background px-3 py-1.5 font-mono text-sm text-foreground transition-colors hover:border-primary hover:text-primary"
                >
                  /{id}
                </Link>
              ))}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-muted">
              Built on first visit
            </dt>
            <dd className="mt-2 flex flex-wrap gap-2">
              {["7", "9", "99"].map((id) => (
                <Link
                  key={id}
                  href={`/rendering/catalog/${id}`}
                  className="rounded-md border border-border bg-background px-3 py-1.5 font-mono text-sm text-foreground transition-colors hover:border-primary hover:text-primary"
                >
                  /{id}
                </Link>
              ))}
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-muted">
          <code className="text-foreground">/99</code> does not exist — that is a
          different case, handled by{" "}
          <code className="text-foreground">notFound()</code>.
        </p>
      </section>

      {/* ── The URL you opened ─────────────────────────────────────────── */}
      <Suspense fallback={<EntrySkeleton />}>
        <EntryDetail params={params} />
      </Suspense>

      {/* ── What to watch ──────────────────────────────────────────────── */}
      <section className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">
          What to watch for
        </h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-muted">
          <li>
            Open{" "}
            <Link href="/rendering/catalog/1" className="font-medium text-primary hover:underline">
              /1
            </Link>
            . No skeleton — the whole page existed before you asked, so it arrives
            complete.
          </li>
          <li>
            Open{" "}
            <Link href="/rendering/catalog/7" className="font-medium text-primary hover:underline">
              /7
            </Link>
            . The title and this text appear first, then a skeleton holds for a
            moment. The frame was ready; the product was not.
          </li>
          <li>
            Reload <code className="text-foreground">/7</code>. <strong className="text-foreground">No
            skeleton this time</strong> — that visit was cached, so it now behaves
            like <code className="text-foreground">/1</code>. Note that{" "}
            <em>First rendered at</em> does not move either.
          </li>
          <li>
            Reload <code className="text-foreground">/1</code> and{" "}
            <code className="text-foreground">/7</code> a few times: both timestamps
            stay put, because both pages are now static. The difference is only{" "}
            <em>when</em> they were built.
          </li>
        </ol>
        <p className="mt-3 rounded-lg bg-primary/10 px-3 py-2 text-xs text-foreground">
          The 0.7 s pause lives <em>inside</em> the data cache scope, so it is paid
          once per URL: at build for <code>/1</code>–<code>/3</code>, on the first
          visit for <code>/7</code>, never on a cache hit. That makes a skeleton a
          reliable signal — if you see one on <code>/1</code>, or on a second visit
          to <code>/7</code>, the cached HTML was not used. Check that you are on{" "}
          <code>npm start</code> after a build (dev re-renders on demand) and that
          the build table lists <code>/1</code>, <code>/2</code>,{" "}
          <code>/3</code> as prerendered entries.
        </p>
      </section>

      {/* ── The two moments ────────────────────────────────────────────── */}
      <section className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">URL</th>
              <th scope="col" className="px-4 py-3 font-medium">During build</th>
              <th scope="col" className="px-4 py-3 font-medium">First visit</th>
              <th scope="col" className="px-4 py-3 font-medium">Later visits</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-muted">
            <tr>
              <td className="px-4 py-3 font-mono text-foreground">/1, /2, /3</td>
              <td className="px-4 py-3">Whole page prerendered</td>
              <td className="px-4 py-3">Instant, from cache</td>
              <td className="px-4 py-3">Instant, from cache</td>
            </tr>
            <tr>
              <td className="px-4 py-3 font-mono text-foreground">/7, /9</td>
              <td className="px-4 py-3">Page frame only</td>
              <td className="px-4 py-3">Frame + skeleton, then the product</td>
              <td className="px-4 py-3">Instant, from cache</td>
            </tr>
            <tr>
              <td className="px-4 py-3 font-mono text-foreground">/99</td>
              <td className="px-4 py-3">Page frame only</td>
              <td className="px-4 py-3">Frame + skeleton, then the 404 UI</td>
              <td className="px-4 py-3">Same again — nothing to cache</td>
            </tr>
          </tbody>
        </table>
      </section>

      {/* ── The rule ───────────────────────────────────────────────────── */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-foreground">
          The one rule that makes it work
        </h2>
        <p className="text-sm text-muted">
          The page must not touch <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">params</code>{" "}
          itself. Pass the promise down and await it inside the boundary:
        </p>

        <pre className="overflow-x-auto rounded-xl border border-border bg-card p-4 text-xs leading-relaxed text-foreground">
          <code>{`// ✅ the frame stays reusable
export default function Page({ params }) {
  return (
    <>
      <Header />
      <Suspense fallback={<Skeleton />}>
        <EntryDetail params={params} />   {/* awaits it in here */}
      </Suspense>
    </>
  )
}

// ❌ the frame now belongs to one URL
export default async function Page({ params }) {
  const { id } = await params;   // too early
  return <EntryDetail id={id} />
}`}</code>
        </pre>

        <div className="rounded-xl border border-border bg-card p-4 text-sm text-muted">
          <p className="font-medium text-foreground">Why the early await is fatal</p>
          <p className="mt-2">
            With the await above the boundary, the page&apos;s output depends on the
            URL, so there is no shared frame to send while the product loads. For
            an unlisted URL there would be nothing to ship instantly — which is the
            entire benefit of the pattern.
          </p>
        </div>
      </section>

      {/* ── Best practices / gotchas ───────────────────────────────────── */}
      <section className="grid gap-4 md:grid-cols-2">
        <article className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-semibold text-foreground">Best practices</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>
              Prebuild only what earns it: the top sellers, the landing pages, the
              URLs that get traffic. The rest costs one render when first opened.
            </li>
            <li>
              Keep <code className="text-foreground">generateStaticParams</code>{" "}
              cheap and free of side channels — it runs during the build.
            </li>
            <li>
              Await <code className="text-foreground">params</code> inside a
              boundary, never above it.
            </li>
            <li>
              Call <code className="text-foreground">notFound()</code> for ids that
              do not exist — &quot;not prebuilt&quot; and &quot;not real&quot; are
              different things.
            </li>
            <li>
              The upgraded page is stored per URL, so the second visitor pays
              nothing for the first visitor&apos;s render.
            </li>
          </ul>
        </article>

        <article className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-semibold text-foreground">Gotchas</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>
              <code className="text-foreground">export const dynamicParams = false</code>{" "}
              does not exist under Cache Components — you cannot make unlisted URLs
              404 by configuration.
            </li>
            <li>
              Prebuilding thousands of URLs makes the build slow and mostly wasted;
              the unlisted path already exists.
            </li>
            <li>
              The first visit to an unlisted URL is a real render. If that URL is
              expensive, consider prebuilding it instead.
            </li>
            <li>
              A flashed 404 here is a streamed 404: HTTP 200 with{" "}
              <code className="text-foreground">noindex</code>, because the frame was
              sent before the lookup finished.
            </li>
          </ul>
        </article>
      </section>

      {/* ── Scale ──────────────────────────────────────────────────────── */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-foreground">
          Doesn&apos;t this fill up the cache?
        </h2>
        <p className="text-sm text-muted">
          Yes — every URL that gets rendered is also stored, so an unlimited URL
          space means an unlimited number of entries. Three things keep that from
          becoming a storage problem:
        </p>
        <ul className="list-disc space-y-2 pl-5 text-sm text-muted">
          <li>
            <strong className="text-foreground">A memory ceiling.</strong> The
            in-memory cache is <strong className="text-foreground">50 MB per server
            instance</strong> by default (
            <code className="text-foreground">cacheMaxMemorySize</code>), so it is
            bounded rather than growing forever.
          </li>
          <li>
            <strong className="text-foreground">An expiry.</strong> The{" "}
            <code className="text-foreground">cacheLife</code> profile&apos;s{" "}
            <code className="text-foreground">expire</code> caps how long an entry
            may be served, so entries nobody reads stop being reused.
          </li>
          <li>
            <strong className="text-foreground">Ephemeral instances.</strong> On
            serverless, a new instance starts with an empty cache.
          </li>
          <li>
            <strong className="text-foreground">Eviction, not failure.</strong> When
            the budget is full the least-recently-used entry is dropped, and the
            next visitor to that URL re-renders it. A full cache means
            &quot;some pages are slower again&quot; — never an error.
          </li>
        </ul>
        <p className="text-sm text-muted">
          Storage is not the real cost. This is: a page opened once pays for a full
          render and a cache write and is then never read again. Popular URLs repay
          that; the long tail never does. So the design question is not &quot;should
          I cache?&quot; but <em>how many URLs deserve it?</em>
        </p>
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border text-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Your URL space
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  What to do
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-muted">
              <tr>
                <td className="px-4 py-3 text-foreground">A small fixed set</td>
                <td className="px-4 py-3">Prebuild all of them.</td>
              </tr>
              <tr>
                <td className="px-4 py-3 text-foreground">
                  Popular head, long tail
                </td>
                <td className="px-4 py-3">
                  Prebuild the head; give the tail a short{" "}
                  <code className="text-foreground">expire</code>.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 text-foreground">
                  Unbounded (user ids, filters)
                </td>
                <td className="px-4 py-3">
                  Don&apos;t cache the page — render it per request, or cache only
                  the data with a short lifetime.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 text-foreground">
                  Junk or invented URLs
                </td>
                <td className="px-4 py-3">
                  Reject before caching — this page checks the id range first, so an
                  invented id never creates an entry.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted">
          Bots are the usual culprit: they invent URLs. One cheap check before any
          fetch or cache write is the difference between a bounded cache and an
          unbounded one.
        </p>
      </section>

      {/* ── When things change ─────────────────────────────────────────── */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-foreground">
          When the data — or the traffic — changes shape
        </h2>

        <p className="text-sm text-muted">
          <strong className="text-foreground">Prices that move every 10 minutes.</strong>{" "}
          Do not shorten the whole page&apos;s lifetime. Cache at the size of the
          thing that actually changes: keep the stable parts long-lived and give the
          volatile part its own scope.
        </p>

        <pre className="overflow-x-auto rounded-xl border border-border bg-card p-4 text-xs leading-relaxed text-foreground">
          <code>{`// stable: title, image, description
async function getProduct(id) {
  "use cache";
  cacheLife("days");          // rebuilt daily at most
  …
}

// volatile: the price
async function getPrice(id) {
  "use cache";
  cacheLife({ revalidate: 600 });   // 10 minutes
  …
}`}</code>
        </pre>

        <p className="text-sm text-muted">
          Only the second scope re-renders — the page around it stays cached. If the
          source can tell you <em>when</em> it changes, prefer a webhook that calls{" "}
          <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">
            updateTag(&quot;price-42&quot;)
          </code>
          : a timer is for &quot;I don&apos;t know when this changes&quot;, a tag is
          for &quot;it changed just now&quot;.
        </p>

        <p className="text-sm text-muted">
          <strong className="text-foreground">When the trend changes.</strong>{" "}
          <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">
            generateStaticParams
          </code>{" "}
          is a build-time list, so changing it means rebuilding — don&apos;t put
          &quot;trending right now&quot; in it. This model warms itself instead: the
          first visitor to a suddenly-popular URL pays for the render and everyone
          after them gets the cached page, while the LRU quietly drops whatever went
          cold. To promote something deliberately, request its URL after a deploy to
          warm it, or rebuild with a new list on a schedule. To demote something,
          there is no &quot;delete this entry&quot; API — invalidate it with{" "}
          <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">
            revalidatePath
          </code>
          , or let its{" "}
          <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">
            expire
          </code>{" "}
          retire it.
        </p>
      </section>

      <p className="text-sm text-muted">
        The timer-based version of this idea is{" "}
        <Link href="/rendering/isr" className="font-medium text-primary hover:underline">
          /rendering/isr
        </Link>
        ; the on-demand version is{" "}
        <Link href="/revalidation/production" className="font-medium text-primary hover:underline">
          /revalidation/production
        </Link>
        .
      </p>
    </div>
  );
}
