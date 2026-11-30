# Next.js Reviewer

A complete, self-contained guide to **every Next.js feature this app uses**, written against
the version this app actually runs: `next@16.5.0-canary.53` + `react@19.3.0`, with
`cacheComponents: true` and `partialPrefetching: true`.

Every entry follows the same shape, so you can skim or look things up:

> **What it is** → **In your code** (the real file) → **Tips** → **Gotchas** → **Doc** (the
> version-matched file to open in `node_modules/next/dist/docs/`)

Nothing here is generic advice; if a tip is not visible in this repo, it says so.

---

## Contents

| | Section | Read when |
|---|---|---|
| 1 | **How to use this** — reading paths, glossary | first |
| 2 | **The mental model** — server/client, App Shell, state | once, then revisit |
| 3 | **Routing** — layouts, pages, groups, params, links | reference |
| 4 | **Rendering** — Server/Client components, Suspense | reference |
| 5 | **Data fetching** — async components, `Promise.all`, memoization | reference |
| 6 | **Caching** — `use cache`, `cacheLife`, `cacheTag`, invalidation | deepest section |
| 7 | **Mutations** — Server Actions, forms, pending state | reference |
| 8 | **Errors, 404, loading** — the four UI boundaries | reference |
| 9 | **Route handlers** — `route.ts` | reference |
| 10 | **Metadata** — titles, templates, OG | reference |
| 11 | **Assets & styling** — fonts, images, Tailwind v4, themes | reference |
| 12 | **Configuration** — `next.config.ts`, tsconfig, ESLint | once |
| 13 | **Next 16 gotchas** — the things that break builds | read before building |
| 14 | **Reading your build** — the route table, verification habits | after changes |
| 15 | **Coverage & what's next** — what you have, what's missing | monthly |
| 16 | **Cheat sheet** — one screen of rules | constant |
| 17 | **Authentication & sessions** — cookie, DAL, proxy, register/login/logout/settings | auth reference |
| 18 | **CRUD end to end** — notes: actions, URL state, cache per user, optimistic UI | CRUD reference |
| A | **Doc index** — which file answers which question | reference |
| B | **Change log** — what this review changed | once |

### Three ways to read this

1. **The 20-minute pass** — §2, then §16. That is the whole model in two screens. Add §17
   when you need the auth chain.
2. **Feature lookup** — jump to the section, read one entry. Every entry is self-contained.
3. **Exercise-driven** — read an entry, then do its **Try it**. Seventeen of these, and the app
   stops looking like a tutorial and starts looking like your own code.

### Glossary (the words the docs use)

| Term | Meaning |
|---|---|
| **RSC / Server Component** | A component that renders only on the server. Default in the App Router. |
| **Client Component** | A component marked `"use client"`. Ships JS, can use hooks and events. |
| **RSC payload** | The compact serialised tree the server streams to the client, next to the HTML. |
| **App Shell** | The prerendered part of a route, served instantly from cache. |
| **Dynamic hole** | A `<Suspense>` hole left in the shell, filled at request time. |
| **PPR** | Partial Prerendering — shell + holes in one response. On by default here. |
| **Cache scope** | The region a `"use cache"` function covers: its return value is stored. |
| **Revalidate** | Time-based refresh of a cache entry. |
| **Invalidate** | Explicitly expire a cache entry after a mutation. |
| **Digest** | A hash Next assigns to a server error so you can find it in the logs. |
| **Hydration** | The browser attaching interactivity to already-rendered HTML. |
| **Session** | A server-side row that says “this browser is signed in as user X”. The cookie points at it. |
| **DAL** | Data Access Layer: the one server-only module that turns a cookie into a user. |
| **Proxy** | `proxy.ts`, the Next 16 replacement for middleware. It runs before a request. |
| **HMAC** | A keyed fingerprint. It proves a value was signed by this app without encrypting it. |
| **scrypt** | A deliberately slow, memory-heavy password hash. Slow is the point. |
| **Salt** | Random bytes added to a password before hashing, so equal passwords hash differently. |

---

## 1. How to use this

Run the app first, in **production** mode, because dev hides or exaggerates several
behaviours:

```bash
npm run build && npm start       # what users actually get
npm run dev                      # fast iteration, slower images, no prefetching
```

Then keep this open beside the code. The most useful habit: after any change, run
`npm run build` and read the route table (§14). It is the only check that sees prerender-time
mistakes — `tsc` and `lint` cannot (§13.5).

---

## 2. The mental model

### 2.1 Two programs, not one

A Next.js app is a **server program** and a **client program** sharing one component tree.

```
Request
  │
  ├─ Server Components render (Node) ── produces HTML + an RSC payload
  │        │
  │        ├─ <Suspense> holes are filled later, as data resolves
  │        └─ "use client" files are NOT executed here; they are referenced
  │
  └─ Browser
         ├─ paints HTML immediately (fast, even before JS)
         ├─ hydrates only the Client Components
         └─ client cache makes later navigations instant
```

Four consequences you should be able to say out loud:

- A Server Component can `await`, read the filesystem, use secrets, query a database. It can
  never use `useState`, `onClick`, or `usePathname`.
- A Client Component *is* rendered on the server for the first HTML, but its interactive life
  starts only after hydration. `"use client"` means "this boundary and everything it imports
  ship to the browser" — not "this is a SPA".
- `children` passed from a Server Component into a Client Component stay server-rendered.
  That is why `app/page.tsx` can hand `<ProductDetails />` to the client `<Modal>`.
- The server still *renders* those children during the page render — the fetch happens
  whether or not the modal is ever opened.

### 2.2 App Shell + dynamic holes

`cacheComponents: true` gives you PPR behaviour on every route:

```
┌─────────────────── App Shell (prerendered, cached) ───────────────────┐
│ <Navbar/>  <h1/>  structural markup  <ProductDetailsSkeleton/>  …     │
├───────────────────────────────────────────────────────────────────────┤
│        dynamic holes → stream at request time (uncached data)         │
└───────────────────────────────────────────────────────────────────────┘
```

- **Cached** work (`use cache`, or a long-enough `cacheLife`) can join the shell.
- **Uncached** work must sit inside `<Suspense>`, or the route cannot be prerendered.
- A cache entry with too short a lifetime is excluded too: `revalidate: 0`, `expire < 5 min`,
  or `stale < 30s` become holes (`04-functions/cacheLife.md` §Prerendering behavior).

> **The rule you will use constantly:** never `await` uncached data in a prerendered tree
> without a `<Suspense>` above it.

Violating it gives a *blocking route*: the dev overlay flags it, and the route stops being
prerenderable. `app/page.tsx` did exactly that before this review.

### 2.3 Where state and data live

| Kind | Lives in | Notes |
|---|---|---|
| Data from a DB/API | Server Component, or a `use cache` function | pass down as props |
| Per-request values (`cookies`, `headers`, `searchParams`) | Server Component → prop to client | never readable inside `use cache` |
| UI state (`open`, `count`) | Client Component | `useState` |
| Shareable URL state (filters, pages) | `searchParams` | survives refresh, is linkable |
| Cross-cutting client state (theme) | context in a `"use client"` provider | `theme-provider.tsx` |

Decision tree for "where does this go?"

1. Needs an event handler or a hook? → **Client Component**. Stop.
2. Needs a secret, the DB, or `await`? → **Server Component**. Stop.
3. Otherwise → **Server Component** (zero client JS).

### 2.4 The five rules

1. Server by default; `"use client"` at the leaves.
2. Uncached data under `<Suspense>`; cached data can join the shell.
3. Caching is opt-in: `use cache` + `cacheLife` + `cacheTag`.
4. Invalidate after writing, not before (`updateTag` / `revalidatePath`).
5. Layouts are not a security boundary. Authorize in every action and handler.

---

## 3. Routing

### 3.1 `layout.tsx` — shared UI that persists

**What it is.** A layout wraps the segments below it and **does not re-render on
navigation** — only its `children` swap. The root layout must render `<html>` and `<body>`.

**In your code.** `app/layout.tsx` (fonts, theme provider, `<Navbar>`, `<main>`),
`app/dashboard/layout.tsx` (a nested layout that adds the sidebar; the user read sits in its
`<Suspense>`).

**Tips**

- Do the expensive, shared setup once in a layout: fonts, providers, nav.
- Layouts can be async and fetch data; that data is shared by every child route.
- A route cannot opt out of a parent layout — nesting is absolute.

**Gotchas**

- A layout is a *root* layout only if no `layout.tsx` sits above it. `app/dashboard/layout.tsx`
  is **nested** inside `app/layout.tsx`, so `/dashboard` still renders the navbar and `<main>`.
- Reading `cookies()` in a layout **outside** `<Suspense>` prevents the route from prerendering.
  The root layout now reads the optional session inside a boundary, so every route has one dynamic
  hole but keeps its static shell (§17.5). Put the boundary around the smallest component that
  needs the user.
- `proxy.ts` is an optimistic gate, not a data source: it checks the cookie signature only and
  never queries the DB. `requireUser()` is still the authoritative check (§17.5).
- `app/dashboard/settings/page.tsx` does not "inherit a dashboard URL" — URLs come from
  folders only, and `layout.tsx`/`page.tsx` never add a segment.

**Doc.** `03-file-conventions/layout.md` · **Try it.** Add `app/dashboard/settings/layout.tsx`
with a sub-nav, and confirm it disappears when you go to `/dashboard`.

### 3.2 `page.tsx` — the leaf that makes a URL exist

**What it is.** A folder is a URL segment, but it 404s until it contains a `page.tsx`.

**In your code.** Every route under `app/`.

**Tips**

- `page.tsx` receives `params` and `searchParams`; both are **Promises** (see 3.4).
- Keep pages thin: compose components, and let the page own metadata and boundaries.
- A page can be sync or async. Only make it async if you `await` in it.

**Gotchas**

- A folder with only a `layout.tsx` (no `page.tsx`) is a valid segment that 404s for that URL.
- `page.tsx` and `route.ts` cannot coexist in the same segment — one renders UI, the other
  returns a `Response`.

**Doc.** `03-file-conventions/page.md`

### 3.3 Route groups — organise without changing the URL

**What it is.** A folder in parentheses, `(name)`, groups files without adding a URL segment.

**In your code.** `app/(main pages)/` holds `about`, `contact`, `files`, `projects` — reachable
at `/about`, not `/main-pages/about`.

**Tips**

- Groups are for shared layouts and code organisation: `(marketing)` and `(shop)` can each
  have their own layout while sharing the URL space.
- Naming with no spaces is conventional (`(main)`, `(site)`, `(app)`); spaces are legal but
  surprising in tooling output.

**Gotchas**

- Two groups cannot produce the same URL path — Next will error on the conflict.
- Multiple *root* layouts require removing `app/layout.tsx` and giving each group its own
  `<html>`/`<body>`.

**Doc.** `03-file-conventions/route-groups.md`

### 3.4 Dynamic segments — `[id]`, `[slug]`, and Promises

**What it is.** A bracketed folder captures a URL value into `params`.

**In your code.** `app/products/[id]/page.tsx`, `app/(main pages)/projects/view/[slug]/page.tsx`.

```tsx
type PageProps = {
  params: Promise<{ slug: string }>;               // ← a Promise in Next 16
  searchParams: Promise<{ description?: string }>;
};

export default async function Page({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const { description } = await searchParams;
  // …
}
```

**Tips**

- `params` is a Promise because the shell can stream before the URL is known. Always `await`.
- Only `await params` in the component that needs it. If a child needs it, pass the Promise
  down and `await` it inside that child's own `<Suspense>` — that is exactly what
  `app/products/[id]/page.tsx` does with `FastProduct` and `RelatedProducts`.
- `next typegen` generates global `PageProps<'/products/[id]'>`, `LayoutProps`, and
  `RouteContext` helpers so you never hand-write these shapes again.

**Gotchas**

- Destructuring without awaiting compiles but yields a Promise where you expect a string.
- `searchParams` is a plain object of `string | string[] | undefined`. Normalise arrays.
- Reading `searchParams` in a page makes that part dynamic — it must be under `<Suspense>`
  for the route to keep prerendering.

**Doc.** `03-file-conventions/dynamic-routes.md` · **Try it.** See the worked
version at `/rendering/catalog/[id]` (§6.10): four URLs chosen at build, the rest built on
first visit.

### 3.5 Catch-all segments — `[...filePath]`

**What it is.** `[...name]` captures one *or more* segments as a `string[]`. `[[...name]]` is
the optional variant that also matches the mount point.

**In your code.** `app/(main pages)/files/[...filePath]/page.tsx` renders
`/files/users/documents/reports` as `["users","documents","reports"]`.

**Tips**

- Join with `filePath.join("/")` for display, but keep the array when you need structure.
- `[[...filePath]]` is what you want if `/files` itself should render something.

**Gotchas**

- `[...filePath]` alone does **not** match `/files` — that URL 404s. This is the one live
  behaviour bug left in the app (§15).
- A catch-all can swallow deeper routes you meant to define separately: more specific folders
  win, but keep the ordering in mind when debugging.

**Doc.** `03-file-conventions/dynamic-routes.md` · **Try it.** Convert to `[[...filePath]]` and
handle `filePath === undefined`.

### 3.6 `next/link` — client-side navigation

**What it is.** `<Link>` prefetches and performs client-side navigation without a full page
load. Plain `<a>` causes a hard navigation and loses client state.

**In your code.** `components/Navbar.tsx` (nine links), `components/ProjectCard.tsx`,
`app/products/page.tsx` (wrapping each card), `app/not-found.tsx`,
`app/revalidation/production/page.tsx` (cross-links between the two demos).

**Tips**

- Use `<Link>` for anything that changes the URL; use `<button onClick>` for actions.
- Wrap a whole card in `<Link>` rather than putting a link inside it — one target, bigger hit
  area.
- With `partialPrefetching: true`, a default `<Link>` prefetches the App Shell; add
  `prefetch={true}` to also resolve `params`, `searchParams`, and cached content for that URL.
- `aria-current="page"` on the active link is cheap and correct — the navbar does it.

**Gotchas**

- A `<Link>` nested inside another `<Link>` is invalid HTML.
- `<Link>` to an external URL is pointless — use `<a>`.
- Dev mode does not prefetch, so navigation feels slower there than in production.

**Doc.** `02-components/link.md`, `02-guides/optimizing-prefetching.md`

### 3.7 Navigation hooks — the client-side URL API

**What it is.** `usePathname`, `useParams`, `useSearchParams`, `useRouter`, and
`useSelectedLayoutSegment`, all from `next/navigation` (not `next/router`).

**In your code.** `components/Navbar.tsx` uses `usePathname` with prefix-aware matching;
`components/BackButton.tsx` uses `useRouter().back()`.

**Tips**

- Active-link logic that survives nesting:
  `pathname === href || pathname.startsWith(href + "/")`. The trailing slash is what stops
  `/` from matching everything.
- `router.push` vs `router.replace`: replace keeps history clean for filter changes.
- Prefer `searchParams` in a Server Component over `useSearchParams` when the value only
  decides what to render.

**Gotchas**

- `useSearchParams` opts the component into client rendering and needs a `<Suspense>`
  boundary (same reason as `usePathname` below).
- With `cacheComponents`, `usePathname` **suspends** on routes whose dynamic params are not
  covered by `generateStaticParams`. That is precisely why `app/layout.tsx` wraps `<Navbar>`
  in `<Suspense>` — without it the build fails (`04-functions/use-pathname.md`).
- `next/router` is the Pages Router hook and does not work here.

**Doc.** `04-functions/use-pathname.md`, `use-router.md`, `use-search-params.md`

---

## 4. Rendering

### 4.1 Server Components — the default

**What it is.** Components with no directive that render on the server only. They never ship
JS to the browser.

**In your code.** Every `page.tsx`, plus `ProductCard`, `ProjectCard`, `ProductDetails`,
`RelatedProducts`, `ProductReviews`.

**Tips**

- `await` data directly in the component; no `useEffect`, no loading state, no client cache.
- Keep them pure and small; compose them like functions.
- Do server-only work (DB, secrets, filesystem) here — it physically cannot leak to the
  client unless you pass values as props.

**Gotchas**

- No hooks, no event handlers, no browser APIs. `window` is undefined.
- `Date`, `Math.random`, `crypto` are I/O during prerender (§13.5).
- An async Server Component **must** be inside a `<Suspense>` if its data is uncached, or the
  route becomes blocking (§2.2).

**Doc.** `01-getting-started/05-server-and-client-components.md`

### 4.2 Client Components — `"use client"`

**What it is.** The directive marks a module boundary: that file and its imports ship to the
browser and can use hooks, state, and events.

**In your code.** `Navbar`, `Counter`, `Timer`, `Modal`, `TimeStamp`, `BackButton`,
`ThemeProvider`, `ThemeToggle`, both error boundaries, and the two production-page components.

**Tips**

- Put `"use client"` as deep as possible. A page-level directive drags the whole subtree with it.
- A component that only *renders* props needs no directive — `ProjectCard` and `ProductCard`
  prove it.
- Client Components can still receive server-rendered `children`.

**Gotchas**

- The directive is viral downward, never upward.
- Importing a server-only module (e.g. one that reads `next/cache`) from a client file breaks
  the bundle — keep such constants in a neutral module or pass them as props.
- `"use client"` does not mean "no SSR": the HTML is still rendered on the server.

**Doc.** `01-directives/use-client.md`

### 4.3 The composition pattern: client shell, server content

**What it is.** A Client Component that receives `children` renders server-produced markup
inside its client-owned shell.

**In your code.** `components/Modal.tsx` owns `useState`/`onClick` for open/close; the page hands
it `<Suspense><ProductDetails /></Suspense>`, which the server renders.

**Tips**

- This is the standard answer to "I need state *around* server content".
- It also means the server fetch happens on page render, even if the modal never opens — if
  the content is expensive, render it lazily or fetch it on the client instead.
- `FeaturedCardPending.tsx` is the same idea for pending state (§7.3).

**Gotchas**

- The client wrapper cannot inspect or modify `children` — treat it as opaque.
- You cannot pass a function as a prop to a Client Component unless it is a Server Action.

**Doc.** `01-getting-started/05-server-and-client-components.md` §Examples

### 4.4 `<Suspense>` and streaming

**What it is.** A React boundary with a fallback. Next prerenders the fallback into the shell
and streams the real content when it resolves.

**In your code.** Three deliberate variants:

| Route | Boundary style | What the user sees |
|---|---|---|
| `/products/[id]` | manual `<Suspense>` per section | details at once, recommendations ~3s later |
| `/products-loading/[id]` | one `loading.tsx` | nothing until the slowest fetch resolves |
| `/products-combined/[id]` | `loading.tsx` + inner `<Suspense>` | page frame, then sections as they land |

**Tips**

- Boundaries are a **product decision**: each one is a promise about what appears when.
- Put the boundary around the *data*, not the page, when only one section is slow.
- Fallbacks should match the real layout's height, or the page jumps when content arrives.

**Gotchas**

- `<Suspense>` around synchronous work does nothing.
- A boundary below a boundary does not re-show the outer fallback.
- Errors inside a boundary are caught by the nearest `error.tsx`, not by `<Suspense>`.

**Doc.** `03-file-conventions/loading.md` · **Try it.** Add a fourth variant with the boundary
only around the header, and compare on a throttled connection.

---

## 5. Data fetching

### 5.1 `async` Server Components

**What it is.** `await` directly in the component body. No `useEffect`, no client state machine.

**In your code.** `components/ProductDetails.tsx` (`getProduct`), `RelatedProducts.tsx`,
`app/revalidation/production/data.ts`.

**Tips**

- Fetch where the data is used; let React dedupe repeats (§5.3).
- Throw on a bad response and let `error.tsx` handle it — don't return half-objects.
- Turn "not found" into `notFound()` at the data boundary, as `getProduct` does. (The Fake
  Store API answers unknown ids with an empty body instead of 404, which is why the code reads
  `res.text()` first.)

**Gotchas**

- An uncached `await` outside `<Suspense>` blocks the route (§2.2).
- Do not call your own Route Handlers from a Server Component — you would add a network hop
  to your own server.

**Doc.** `01-getting-started/06-fetching-data.md`

### 5.2 Parallel fetching — `Promise.all`

**What it is.** Start independent requests together rather than awaiting them in sequence.

**In your code.** `app/products-loading/[id]/page.tsx` (`getProduct` + `getRelatedProducts`),
`app/revalidation/production/page.tsx` (`getFeaturedProduct` + `getCatalog`).

**Tips**

- Any two fetches that do not depend on each other belong in one `Promise.all`.
- For partial independence, start the promises early and `await` them where needed.

**Gotchas**

- A waterfall is easy to write by accident: `const a = await getA(); const b = await getB();`
  doubles latency for no reason.
- `Promise.all` rejects on the first failure. If one side is optional, catch it individually.

**Doc.** `01-getting-started/06-fetching-data.md` §Parallel data fetching

### 5.3 Request memoization

**What it is.** Identical `GET` fetches with the same options during one render pass are
executed once and shared. It lasts for the request, not across requests.

**In your code.** Not demonstrated — every fetch appears once.

**Tips**

- This is why you can fetch the same URL in a layout and a page without doubling traffic.
- Pass `{ signal: new AbortController().signal }` to opt out.

**Gotchas**

- Memoization does **not** apply inside Route Handlers (they are not part of the React tree).
- It is not caching: the next request fetches again.

**Doc.** `04-functions/fetch.md` §Memoization · **Try it.** Call `getProduct(1)` from two
sibling Server Components and log inside `getProduct`; you should see one line.

---

## 6. Caching

This is the section to read twice. The model changed completely in Next 16, and most tutorials
describe the old one.

### 6.1 The model in one picture

```
uncached by default ──► wrap work in `use cache` ──► give it a `cacheLife`
                                                        │
                                                        └─► tag it with `cacheTag`
                                                                 │
                                             mutate ──► updateTag / revalidateTag / revalidatePath
```

Everything is opt-in. `fetch` is no longer cached by default, and the old route segment
configs (`dynamic`, `revalidate`, `fetchCache`, `dynamicParams`) are **removed** when
`cacheComponents` is on (§13.1).

### 6.2 `"use cache"` — the cache scope

**What it is.** A directive that stores an async function's (or component's) return value in
the server cache.

**In your code.** `app/revalidation/page.tsx` `getCatalog`,
`app/revalidation/production/data.ts` `getCatalog` and `getFeaturedProduct`.

```ts
async function getCatalog() {
  "use cache";
  cacheLife({ revalidate: 60 });
  cacheTag(CATALOG_TAG);
  const res = await fetch("https://fakestoreapi.com/products?limit=8");
  return (await res.json()) as Product[];
}
```

**Tips**

- Cache at the **data** level (a function) rather than the page, so several pages share it.
- Set `cacheLife` explicitly in every scope; the implicit `default` is harder to reason about.
- The cache key is the build id + function id + serialised arguments + captured closure
  variables. That is why `getFeaturedProduct()` reads `featuredProductId` *inside* the scope:
  changing it cannot create a new entry, only `updateTag` can.
- Arguments and return values must be serialisable (no class instances, no functions except
  pass-through).

**Gotchas**

- `cookies()`, `headers()`, and `searchParams` are **forbidden inside** a `use cache` scope.
  Read them outside and pass values as arguments.
- The function must be async.
- A short-lived cache nested inside a scope without `cacheLife` fails the build
  (`04-functions/cacheLife.md` §Nested short-lived caches).
- With the default in-memory handler, entries live per server instance; `use cache: remote`
  exists for distributed setups.

**Doc.** `01-directives/use-cache.md`

### 6.3 `cacheLife` — how long it stays fresh

**What it is.** Sets `stale` (client), `revalidate` (server refresh), and `expire` (hard stop).

**In your code.** `cacheLife({ revalidate: 60 })` on `/revalidation`;
`cacheLife({ stale: 60, revalidate: 300, expire: 3600 })` for the catalog and
`{ stale: 30, revalidate: 60, expire: 3600 }` for the featured product.

| Preset | stale | revalidate | expire |
|---|---|---|---|
| `default` | 5 min | 15 min | never |
| `seconds` | 30 s | 1 s | 1 min |
| `minutes` | 5 min | 1 min | 1 hour |
| `hours` | 5 min | 1 hour | 1 day |
| `days` | 5 min | 1 day | 1 week |
| `weeks` | 5 min | 1 week | 30 days |
| `max` | 5 min | 30 days | 1 year |

**Tips**

- Prefer a named preset for readability; use an object when you need an exact TTL.
- `expire` must be longer than `revalidate`, or Next throws.
- Short lifetimes change *where* content is delivered, not just how fresh it is (next bullet).

**Gotchas**

- `revalidate: 0`, `expire < 5 min`, or `stale < 30s` exclude the content from prerenders —
  it becomes a dynamic hole and needs a `<Suspense>` boundary.
- The build table's `Revalidate`/`Expire` columns come from these profiles. A route with no
  `use cache` shows no columns at all (§14).

**Doc.** `04-functions/cacheLife.md`

### 6.4 `cacheTag` — make a cache invalidatable

**What it is.** Labels a cache entry so a mutation can expire exactly that data.

**In your code.** `CATALOG_TAG` and `FEATURED_PRODUCT_TAG` in `production/data.ts`, kept as
exported constants so the action and the read cannot drift.

**Tips**

- Tag by *entity* (`product-42`) when you mutate one record, by *collection* (`catalog`) when
  you mutate a list. You can call `cacheTag` more than once.
- Keep tag strings in one module. A typo is a silent invalidation failure.

**Gotchas**

- A tag only helps if *some* cached scope applies it. Tagging an uncached function does nothing.
- `revalidatePath` ignores tags and clears a whole route — broader than people expect.

**Doc.** `04-functions/cacheTag.md`

### 6.5 Invalidation — four verbs, four meanings

| API | Semantics | Use for |
|---|---|---|
| `updateTag(tag)` | expire **and** refresh in the same request; Server Actions only | read-your-own-writes |
| `revalidateTag(tag, profile)` | mark stale, serve stale while revalidating; **needs a 2nd arg in 16** | content where lag is fine |
| `revalidatePath(path)` | clear a whole route | a page-specific demo |
| `refresh()` | re-render the client router, no cache clearing | UI-only follow-up |

**In your code.** `production/actions.ts` uses `updateTag` (after writing);
`revalidation/actions.ts` uses `revalidatePath("/revalidation")`.

**Tips**

- The order is always **authorize → validate → write → invalidate**. Invalidate last, or the
  re-render may read stale data.
- Prefer `updateTag` in a form submit: the user sees their change immediately.
- Prefer `revalidateTag` when a CDN or another page can tolerate a moment of staleness.

**Gotchas**

- `revalidateTag("x")` with one argument is a type error in 16.
- `updateTag` is Server-Actions-only — it is not available in a Route Handler.
- Both clear client cache entries only under specific `expire` conditions
  (`04-functions/cacheLife.md` §Client cache behavior).

**Doc.** `04-functions/updateTag.md`, `revalidateTag.md`, `revalidatePath.md`, `refresh.md`

**Try it.** Add a "refresh catalog" action using `revalidateTag(CATALOG_TAG, "max")` and
compare how long the old price stays visible versus `updateTag`.

### 6.6 PPR, the App Shell, and prefetching

**What it is.** With `cacheComponents` + `partialPrefetching`, each route has a static shell
that is prefetched once per route and shared by every link pointing at it.

**In your code.** `next.config.ts` turns both on; `app/layout.tsx` provides the shell;
every route in the build table marked `◐` has one.

**Tips**

- Content that depends on `params` or `searchParams` resolves *after* navigation by default.
  If a page must be instant on click, use `<Link prefetch={true}>`.
- Reading `cookies()`/`headers()` outside `<Suspense>` prevents prerendering. Inside a boundary
  it becomes a dynamic hole, not part of the shared shell: the shell is reused, the user-specific
  part streams in. `use cache: private` can give session-derived content a lifetime, but this app
  keeps the navbar read request-time (§17.5).

**Gotchas**

- Without `partialPrefetching` set explicitly, the build logs a warning. `partialPrefetching`
  also throws at config validation if `cacheComponents` is off.
- `prefetch={true}` on a route that has not opted in produces a dev warning.

**Doc.** `05-config/01-next-config-js/partialPrefetching.md`, `02-guides/optimizing-prefetching.md`

### 6.7 The legacy lever — `fetch(url, { cache })`

**What it is.** The pre-16 way to cache a request: `{ cache: "force-cache" }` or `"no-store"`.

**In your code.** `app/products/page.tsx` still uses `cache: "force-cache"`;
`getProduct` and `getRelatedProducts` use `cache: "no-store"`.

**Tips**

- It still works — `force-cache` populates the fetch cache, `no-store` forces request-time
  fetching — but it sits *outside* the Cache Components model.
- Migrate to `use cache` + `cacheLife` so freshness is expressed in one place.

**Gotchas**

- `no-store` is redundant here: with `cacheComponents`, uncached is already the default.
- `force-cache` with no `revalidate` means **never revalidate**. Your `/products` list is
  frozen at build time until you redeploy — visible in the build table as a missing
  `Revalidate` column.

**Doc.** `04-functions/fetch.md`, `02-guides/migrating-to-cache-components.md` §fetch cache options

**Try it.** Convert `app/products/page.tsx` to `getProducts()` with `"use cache"` +
`cacheLife("hours")` and watch the `1h` column appear in the build table.

### 6.8 Observing the cache

- `NEXT_PRIVATE_DEBUG_CACHE=1 npm run dev` — hit/miss/revalidate logging.
- The `Cache` prefix on console lines from cached functions in dev.
- The build table's `Revalidate` / `Expire` columns (§14).
- DevTools → Navigation Inspector → **Pause on navigations** — freeze the App Shell and see
  what is prerendered versus streamed.

### 6.9 SSG and ISR, concretely

Both are the same `use cache` scope; only the lifetime differs. Isolated demos live at
`/rendering/ssg` and `/rendering/isr`.

| | SSG — `/rendering/ssg` | ISR — `/rendering/isr` |
|---|---|---|
| Lifetime | `cacheLife("max")` → 30-day revalidate, 1-year expire | `cacheLife({ stale: 300, revalidate: 10, expire: 3600 })` |
| Rebuilt | only by a deploy, because the cache key includes the build id | every 10 s, in the background |
| What the user sees | identical HTML until you ship | one stale response after expiry, then the new one |
| Build table | `○`, reporting `30d / 1y` | `○`, reporting `10s / 1h` |

Two details that are easy to get wrong:

- **SSG is "long-lived", not "never".** `cacheLife("max")` still revalidates every 30 days; the
  reason it feels static is that a deploy changes the build id and therefore the cache key.
- **A lifetime can be too short to prerender.** `expire < 5 min`, `revalidate: 0`, or
  `stale < 30 s` push the content out of the shell and into a dynamic hole (§2.2). That is why
  the ISR demo uses `expire: 3600` rather than 30 seconds.

**Try it.** On `/rendering/ssg`, delete the `cacheLife("max")` line and rebuild: the route table
grows a `15m` under *Revalidate* (the implicit `default` profile), and the page becomes ISR.
That single line is the difference between the two topics.

### 6.10 Prebuild some, upgrade the rest

`generateStaticParams` decides which URLs exist **at build**. Everything else is not a 404 —
it gets the page frame immediately, is rendered on first visit, and is stored as a normal ISR
entry. Demo: `/rendering/catalog/1`.

| URL | During build | First visit | Later visits |
|---|---|---|---|
| listed in `generateStaticParams` | whole page prerendered | instant, from cache | instant, from cache |
| not listed | page frame only | frame + fallback, then the content | instant, from cache |

The rule that makes it work: **the page must not `await params`**. Pass the promise into a
component inside `<Suspense>`; awaiting it earlier binds the frame to one URL and there is
nothing reusable left to send.

Two constraints under Cache Components: `dynamicParams` does not exist, so unlisted URLs
cannot be turned into 404s by configuration — call `notFound()` when the lookup fails; and
"not prebuilt" is not the same thing as "does not exist".

**Bound the URL space.** Every URL that gets rendered is also stored, so an unbounded param
(`/user/[id]`, `/search/[query]`) means an unbounded cache. What keeps it finite is
`cacheMaxMemorySize` (**50 MB per server instance, total** — one LRU per process, sized by the
summed bytes of every entry, plus a second one for `use cache`), the profile's `expire`, and
ephemeral instances. When the budget is full the **least-recently-used entry is evicted** and
the next visitor re-renders it, so a full cache degrades to "slower", never to an error. But
the real cost is the long tail: a page opened once pays a full render and a cache write and is
never read again. Prebuild the popular head, give the tail a short `expire`, don't cache
genuinely unbounded routes, and reject junk ids *before* anything is cached — bots invent URLs.

**Cache at the size of what changes.** A price that moves every 10 minutes should not shorten
the whole page's lifetime; give the price its own `use cache` scope with `revalidate: 600` and
leave the title/description on a long profile. When the source knows *when* it changed, prefer
a webhook calling `updateTag("price-42")` over a timer.

**Trends do not belong in `generateStaticParams`.** That list is build-time: changing it means
rebuilding. The upgrade path warms itself instead — the first visitor to a newly popular URL
pays for the render, later ones hit the cache, and the LRU drops what went cold. There is no
"delete this entry" API; invalidate with `revalidatePath` or let `expire` retire it.

### 6.11 Three cache scopes

Demo: `/rendering/cache-scopes`. The code shape is nearly identical; the answer to "who shares
this?" is not.

| | `use cache` | `use cache: remote` | `use cache: private` |
|---|---|---|---|
| Shared by | everyone | everyone | one browser |
| Stored in | instance memory, or your handler | the `remote` handler | nothing, server-side |
| `cookies()` inside | no — pass the value as an argument | no — same | **yes** |
| Survives a restart | no | yes, if the store does | n/a |
| Survives a deploy | no | no | n/a |
| Extra cost | none | network lookup + storage | none |

Two facts decide whether a demo of this tells the truth:

- **`remote` without `cacheHandlers` is just the in-memory LRU** (`cacheHandlers.md`: "If you
  don't configure `cacheHandlers`, Next.js uses an in-memory LRU for both `default` and
  `remote`"). The directive selects a handler; it does not conjure storage. Locally it behaves
  exactly like `use cache`.
- **`private` is not a per-user server cache.** In production the result is never stored across
  requests — it is reused within one request, plus the client router's `stale` window. In
  development Next *does* keep a cookie-keyed memory entry, so the same code looks cached in
  dev and uncached in prod. That reversal is the thing to know before trusting a local test.

Everything invalidates on deploy, because the build id is part of every cache key.

---

## 7. Mutations

### 7.1 Server Actions — `"use server"`

**What it is.** An async function the client can call as a POST endpoint. Declared with
`"use server"` at the top of the file (all exports) or the top of the function.

**In your code.** `app/revalidation/actions.ts` (`refreshCatalog`),
`app/revalidation/production/actions.ts` (`setFeaturedProduct`).

**Tips**

- Actions are the default way to mutate. Reach for a Route Handler only when a non-browser
  client needs the endpoint.
- Validate everything from `FormData` — it arrives as strings.
- Do authorization *inside* the action. It is a public endpoint; a hidden button is not a
  permission check.

**Gotchas**

- Arguments and return values must be serialisable.
- Actions run on the server, but they are reachable by anyone who can guess the endpoint.
- Throwing sends the user to the nearest `error.tsx`; return an error value instead if you
  want inline messaging (§7.4).

**Doc.** `01-directives/use-server.md`, `01-getting-started/07-mutating-data.md`

### 7.2 `<form action={serverAction}>`

**What it is.** A form whose action is a Server Action. It works **without JavaScript** — the
browser posts and the server re-renders.

**In your code.** `app/revalidation/page.tsx` (a submit button form),
`app/revalidation/production/page.tsx` (the whole two-card panel is one form).

**Tips**

- Prefer this over `onClick` + `fetch`: you get progressive enhancement and pending state.
- Use `hidden` inputs for context (ids, redirect targets).
- A server-rendered `<form action={...}>` is the cheapest way to make a mutation work on a
  slow device.

**Gotchas**

- The action must be a **Server Action**: either imported from a `"use server"` module, or
  declared inline with `"use server"` as the first statement of the function body. A plain
  async function from a Server Component cannot be passed to `<form action>`.
- Nested `<form>` elements are invalid HTML. This is why the picker renders no form of its
  own (§7.3).

**Doc.** `01-getting-started/07-mutating-data.md`

### 7.3 `useFormStatus` — pending state from anywhere inside the form

**What it is.** A hook that reports the status of the **nearest ancestor `<form>`**, from any
depth. It must be used in a Client Component.

**In your code.** `FeaturedProductPicker.tsx` (button label "Saving…"),
`FeaturedCardPending.tsx` (swaps the featured card for a skeleton).

**Tips**

- One hook, one source of truth: both the button and the card read the same `pending`, so they
  cannot disagree.
- Because it reads an *ancestor*, a component only sees the status if a form wraps it — even a
  sibling of the button.
- `<form action={serverAction}>` + `useFormStatus` gives you a loading state with almost no
  client state.

**Gotchas**

- It returns `{ pending: false }` outside a form, silently. If a skeleton never appears, check
  the form ancestry first.
- It only covers a form action submission, not an arbitrary `await` in an event handler.
- `useActionState` is the alternative when you also need the action's returned value (§7.4).

**Doc.** React's `useFormStatus` · **Try it.** Move the featured card *outside* the form and
watch the skeleton stop working.

### 7.4 `useActionState` — when you need the result too

**What it is.** `useActionState(action, initialState)` returns `[state, formAction, isPending]`,
where `action` has the signature `(prevState, formData) => newState`.

**In your code.** Not used yet — this is the natural next step (§15).

**Tips**

- Return `{ error }` instead of throwing, so validation messages render inline.
- Works with `<form action={formAction}>` and keeps progressive enhancement.

**Gotchas**

- Changing an existing action's signature breaks existing `<form action={...}>` usages.
- `isPending` covers the action *and* the resulting re-render, which is usually what you want.

**Doc.** `02-guides/forms.md`

### 7.5 The mutation order: authorize → validate → write → invalidate

**In your code.** `production/actions.ts` is the model:

```ts
export async function setFeaturedProduct(formData: FormData) {
  const productId = Number(formData.get("productId"));
  if (!Number.isInteger(productId) || productId <= 0) throw new Error("Invalid product id");
  writeFeaturedProductId(productId);      // 1. write
  updateTag(FEATURED_PRODUCT_TAG);        // 2. invalidate
}
```

**Tips**

- Invalidate last, so the re-render sees the new value.
- In a real app, the first two lines are `await requireUser()` and a schema parse.
- Write to the source of truth first, cache second. Never cache-then-write.

**Gotchas**

- Missing authorization is the single most common Server Action bug.
- Invalidating more than you need (e.g. `revalidatePath("/")`) throws away the whole page's
  cache for one row.

---

## 8. Errors, 404, and loading

Four boundaries, four different blast radii:

```
global-error.tsx   ← the root layout itself failed (replaces <html>/<body>)
  error.tsx        ← this segment's page / nested layouts threw
    not-found.tsx  ← notFound() was called, or the URL matched nothing
      loading.tsx  ← the segment is streaming
```

### 8.1 `error.tsx`

**What it is.** A Client Component error boundary for its segment. Receives `{ error, retry }`
and may also use `reset`.

**In your code.** `app/error.tsx` (whole app), `app/(main pages)/projects/view/[slug]/error.tsx`
(the simulated error demo).

**Tips**

- Use `retry()` to re-fetch and re-render. Use `reset()` only when you want to clear the error
  *without* re-fetching.
- Log `error` to your reporting service, and show `error.digest` to the user — in production
  the message is generic, the digest is the only link to the server log.
- `type="button"` on the retry button; focus should land somewhere sensible.

**Gotchas**

- It does not catch errors thrown by the **same segment's** `layout.tsx` — the boundary sits
  inside that layout.
- It must be a Client Component. `metadata` exports are not allowed.
- `error` is `unknown`; narrow it before reading `.message`.

**Doc.** `03-file-conventions/error.md`

### 8.2 `global-error.tsx`

**What it is.** The last-resort boundary for the root layout, which `app/error.tsx` cannot
catch.

**In your code.** `app/global-error.tsx` — renders its own `<html>`/`<body>` with inline styles.

**Tips**

- Because it replaces the root layout, it gets **no global CSS**: Tailwind classes and your
  `.dark` tokens do nothing. Inline styles or a dedicated import only.
- Re-apply the theme here if you support dark mode, or the crash screen ignores it.
- Use React's `<title>` element instead of exporting `metadata`.

**Gotchas**

- Easy to forget entirely; then a root-layout crash shows Next's unstyled default.
- A bug *in* this file is unrecoverable.

**Doc.** `03-file-conventions/error.md` §global-error

### 8.3 `not-found.tsx` and `notFound()`

**What it is.** `notFound()` throws a framework interrupt that renders the nearest
`not-found.tsx`. Any unmatched URL renders the root one.

**In your code.** `app/not-found.tsx` (themed 404), and
`app/(main pages)/projects/view/[slug]/not-found.tsx` (segment-level).

**Tips**

- Call `notFound()` where you discover the absence — inside the data function
  (`getProduct` does) — rather than after rendering half a page.
- Style the root `not-found.tsx`. Next's built-in 404 follows the OS colour scheme and ignores
  your `.dark` class.

**Gotchas**

- **A streamed 404 is HTTP 200.** Once the shell is flushed, the status is already sent, and
  Next adds `<meta name="robots" content="noindex">` instead. Your `/projects/view/not-found`
  demo behaves exactly this way because of the 3-second delay.
- To return a real 404, decide before streaming starts: check in `proxy.ts`, or don't hide the
  check behind a slow boundary.

**Doc.** `03-file-conventions/not-found.md`, `04-functions/not-found.md`

### 8.4 `loading.tsx`

**What it is.** Sugar for wrapping the segment's page in `<Suspense>` with this component as
the fallback. It is prerendered into the shell.

**In your code.** Four of them: `projects/view/[slug]/`, `products-loading/[id]/`,
`products-combined/[id]/`, and the nav skeleton in `app/layout.tsx`.

**Tips**

- Make the skeleton the same height as the real content, or the page jumps on arrival.
- A `loading.tsx` covers the **whole segment**; inner `<Suspense>` gives finer control.
- `aria-busy` plus an `sr-only` "Loading…" makes skeletons accessible — this app does it
  consistently.

**Gotchas**

- It is not a spinner toggle you enable; it always applies to the segment.
- Because it starts the stream, it also fixes the status code at 200 (see 8.3).

**Doc.** `03-file-conventions/loading.md`

---

## 9. Route handlers

### 9.1 `route.ts` — a web-standard endpoint

**What it is.** A file exporting HTTP method functions (`GET`, `POST`, …) that return a
`Response`. It replaces the Pages Router's API routes.

**In your code.** `app/api/students/route.ts` (mock data with `?delay`, `?fail`, `?random`),
`app/api/subjects/route.ts` (a stub with no request access).

**Tips**

- Use it for clients you do not control: webhooks, mobile apps, third parties, file uploads.
- With `cacheComponents`, `GET` handlers follow the page prerendering model: no request access
  means it can be prerendered (your `/api/subjects` is `○` Static).
- Use `request.nextUrl.searchParams`, not `new URL(request.url).searchParams`.
- Validate query strings. `Number("abc")` is `NaN`, and `status: NaN` throws a `RangeError`
  instead of returning your JSON error — your students route guards against this.

**Gotchas**

- Do **not** call your own Route Handler from a Server Component/Template: that is an extra
  network round trip to yourself. Call the data function directly.
- A blanket `try/catch` can swallow Next's internal "this route must be dynamic" signal. The
  comments in `api/subjects/route.ts` explain why that `try/catch` was removed.
- `params` in a handler is a Promise, like pages.

**Doc.** `01-getting-started/15-route-handlers.md`, `03-file-conventions/route.md`

### 9.2 `NextRequest` / `NextResponse`

**What it is.** Thin subclasses of the standard `Request`/`Response` with Next helpers:
`nextUrl`, `cookies`, `redirect`, `json`.

**In your code.** `app/api/students/route.ts`.

**Tips**

- `NextRequest` is a type *and* a value. Import it as a type when you only annotate.
- `NextResponse.json(body, { status })` is the common case.

**Doc.** `04-functions/next-request.md`, `next-response.md`

---

## 10. Metadata

### 10.1 The `metadata` export

**What it is.** A static object exported from a layout or page; Next renders the tags into
`<head>`.

**In your code.** Every `page.tsx` exports `metadata`; `app/layout.tsx` sets a **title
template**:

```ts
export const metadata: Metadata = {
  title: { default: "My App", template: "%s | My App" },
  description: "My Next.js app",
};
```

**Tips**

- Set a template in the root layout, then export a bare `title` per page. Titles compose
  instead of replacing each other.
- Keep descriptions under ~160 characters and specific.
- `metadata` is server-only and static — no hooks, no `await`.

**Gotchas**

- Metadata from a page merges over its parent layout's. A page `title` replaces the parent
  title unless the parent defines `title.template`, in which case the child title is formatted
  through it.
- Client Components cannot export `metadata`.

**Doc.** `04-functions/generate-metadata.md`

### 10.2 `generateMetadata` — metadata from data

**What it is.** An async function returning `Metadata`, for values that depend on `params`.

**In your code.** Not used yet — `/products/[id]` still has a generic title.

**Tips**

- It receives the same `{ params, searchParams }` as the page (as Promises).
- Fetch inside it; Next memoizes identical fetches within the request.
- Use it with `metadataBase` for absolute OG URLs.

**Gotchas**

- It can slow down the response — it runs before the shell is sent, unless Next decides to
  stream metadata for that user agent.
- Throwing here breaks the whole page, not just the head.

**Doc.** `04-functions/generate-metadata.md` · **Try it.** Give `/products/[id]` a per-product
title and `openGraph.images`.

### 10.3 Not yet in the app

`metadataBase`, `opengraph-image.tsx`, `sitemap.ts`, `robots.ts`, `manifest.ts`, JSON-LD.
All small, all worth doing once (§15).

**Doc.** `03-file-conventions/01-metadata/`

---

## 11. Assets and styling

### 11.1 `next/font`

**What it is.** Downloads the font at build time, self-hosts it, and generates the CSS — no
third-party request, no layout shift.

**In your code.** `app/layout.tsx` (Geist Sans + Mono as CSS variables on `<html>`);
`app/(main pages)/contact/page.tsx` (a page-scoped Playfair Display).

**Tips**

- Put `font.variable` on `<html>`, not `<body>`, so Tailwind's `--default-font-family` resolves
  at the document root.
- One global font family is the norm; add a decorative font per route only when it earns its
  weight.
- `display: "swap"` avoids invisible text while the font loads.

**Gotchas**

- A font variable defined on a page is only in scope inside that page's tree. Using it
  elsewhere silently falls back — which is why `/contact`'s heading uses `.contact-heading`
  locally.
- Do not add a `<link>` to Google Fonts as well; you would double-fetch.

**Doc.** `02-components/font.md`

### 11.2 `next/image`

**What it is.** An `<img>` wrapper that serves resized modern formats through `/_next/image`,
reserves layout space, and generates a `srcset`.

**In your code.** `ProductCard`, `ProductDetailsView`, and the featured card and picker tiles in
`/revalidation/production`.

**Tips**

- Remote images need `images.remotePatterns` in `next.config.ts` — this app allow-lists
  `fakestoreapi.com/img/**`. Narrow the `pathname`: it is an SSRF guard.
- Use `fill` + a positioned parent when you do not know the source dimensions; `object-cover`
  crops, `object-contain` letterboxes.
- Always set `sizes` — it tells the browser the real slot width, so it can pick the smallest
  candidate. It also decides the cache key.
- For an LCP image: `loading="eager"` and optionally `preload={true}`.

**Gotchas**

- `priority` is **deprecated in 16** — use `preload`. Old tutorials will mislead you.
- The optimized URL is cached per (image, width, quality) for 4 hours by default, so an image
  that changes on user action is a *cold* miss every time (§13.6).
- The optimizer does not forward request headers: auth-gated images need `unoptimized`.

**Doc.** `02-components/image.md`, `05-config/01-next-config-js/images.md`

### 11.3 Tailwind v4 with semantic tokens

**What it is.** Tailwind v4 is CSS-first: `@import "tailwindcss"`, tokens declared as CSS
custom properties, utilities generated from them.

**In your code.** `app/globals.css` is worth reading in full — it is genuinely well built:

```css
@import "tailwindcss";
@custom-variant dark (&:where(.dark, .dark *));   /* makes `dark:` follow .dark */

:root { --background: #f8fafc; --card: #fff; /* … */ }
.dark  { --background: #0b1120; --card: #1e293b; }

@theme inline {                    /* tokens → utilities */
  --color-background: var(--background);
  --color-card: var(--card);
}
```

**Tips**

- `@theme inline` makes utilities emit `var(--token)`, which is what lets `.dark` override a
  utility without touching components. This is why dark mode needed zero component edits.
- Name tokens by **role** (`--card`, `--muted`, `--danger`), not by colour (`--slate-800`).
- Put base element styles in `@layer base` so utilities can still override them.

**Gotchas**

- Without `@custom-variant dark`, Tailwind v4's `dark:` compiles to
  `@media (prefers-color-scheme: dark)` and ignores your class.
- Never declare `--radius-sm: var(--radius-sm)` — a self-reference that only appears to work
  while unlayered CSS wins the cascade. The radii now live in a plain `@theme` block.
- Unlayered CSS beats every layered rule. One stray `body { … }` can silently beat your
  utilities.

**Doc.** `01-getting-started/11-css.md`

### 11.4 `next-themes` + `suppressHydrationWarning`

**What it is.** A provider that sets the theme class **before first paint** via an inline
script, so there is no flash of the wrong theme.

**In your code.** `components/theme-provider.tsx` (`"use client"` wrapper so the root layout
stays a Server Component), `theme-toggle.tsx` (3-state cycle), `app/layout.tsx`
(`suppressHydrationWarning` on `<html>`).

**Tips**

- Keep the provider in its own `"use client"` file — the layout needs to export `metadata`, so
  it cannot be a Client Component itself.
- Use `theme` (not `resolvedTheme`) to keep the "system" option representable.
- `suppressHydrationWarning` belongs on `<html>` only, because that is the element the
  pre-paint script mutates.

**Gotchas**

- Without `suppressHydrationWarning`, React warns on every load.
- `disableTransitionOnChange` prevents every `transition-colors` element from animating during
  a theme flip.
- Pre-hydration the page is always the light theme unless JS runs — the accepted trade of the
  class strategy.

**Doc.** `02-guides/preventing-flash-before-hydration.md`

---

## 12. Configuration

### 12.1 `next.config.ts`

```ts
const nextConfig: NextConfig = {
  experimental: { agentFeedback: true },
  cacheComponents: true,
  partialPrefetching: true,
  images: { remotePatterns: [{ protocol: "https", hostname: "fakestoreapi.com", pathname: "/img/**" }] },
  turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } } },
};
```

**Tips**

- `cacheComponents` + `partialPrefetching` are a pair; set both explicitly to silence the
  config warning.
- `remotePatterns` should be as narrow as the host allows.
- Config is TypeScript here, so a typo is a type error rather than a runtime surprise.

**Doc.** `05-config/01-next-config-js/`

### 12.2 TypeScript, ESLint, and scripts

**In your code.** `tsconfig.json` (strict, `@/*` → project root), `eslint.config.mjs`
(flat config: `core-web-vitals` + `typescript`), `package.json` scripts.

**Tips**

- `@/*` keeps imports readable and survives file moves.
- Keep `npm run lint` as plain `eslint` — `next lint` was removed in 16 and `next build` no
  longer lints.
- `strict: true` plus `noUncheckedIndexedAccess` (not enabled here) catches array access bugs.

**Doc.** `05-config/02-typescript.md`, `05-config/03-eslint.md`

---

## 13. Next 16 gotchas

The things that cost real time in this project. Each one is a build failure or a silent
wrongness, not a stylistic preference.

### 13.1 Route segment configs are gone

With `cacheComponents`, `export const dynamic`, `revalidate`, `fetchCache`, and `dynamicParams`
are **removed**. There is no `force-dynamic` escape hatch; dynamism is inferred from what the
code reads. Caching is expressed with `use cache` + `cacheLife`.

New and cacheComponents-only: `instant` (validate that navigation is instant) and `ensureStatic`
(require a stage to stay static).

**Doc.** `03-file-conventions/02-route-segment-config/index.md`

### 13.2 `params`, `searchParams`, `cookies()`, `headers()` are Promises

Sync access was removed in 16, not just deprecated. `await` them, and type them as
`Promise<…>`.

### 13.3 `revalidateTag` needs two arguments

`revalidateTag(tag, profile)` — e.g. `revalidateTag("posts", "max")`. One argument is a type
error. For read-your-own-writes use `updateTag(tag)` in a Server Action.

### 13.4 `middleware.ts` is `proxy.ts`

Same role, renamed, Node.js runtime only. Function export `proxy` instead of `middleware`.
This app uses it as a signature-only gate for `/dashboard/*`; the DAL is the authoritative check
(§17.5).

### 13.5 The clock, `Math.random`, and `crypto` are I/O during prerender

Next patches `Date`, `Math.random`, and `crypto` in the server runtime
(`node-environment-extensions/date.js`, `random.js`, `web-crypto.js`). Reading them while
prerendering aborts the build:

```
Error: Route "/": Next.js encountered the unstable value `new Date()` in a Client Component.
```

Note *where* it bites: inside a **Client Component's render** — rendering a client component on
the server is still rendering.

React 19 closes the obvious escape, so the trap has two jaws:

| Attempt | Verdict |
|---|---|
| `useEffect(() => setTime(new Date()), [])` | ❌ `react-hooks/set-state-in-effect` |
| `{new Date().toLocaleTimeString()}` in JSX | ❌ build abort |
| `<Suspense>` around it | ✅ but turns the component into a dynamic hole |
| `useSyncExternalStore` with a server snapshot | ✅ **use this** for a client-only value |
| `await io()` before the read, inside a boundary | ✅ **use this** when the value should differ per request |

```tsx
let renderedAt: string | null = null;
const subscribe = () => () => {};
const getSnapshot = () => (renderedAt ??= new Date().toLocaleTimeString());
const getServerSnapshot = () => "…";
```

Why it is airtight: React's server renderer implements `useSyncExternalStore` as
`return getServerSnapshot()` and never calls `getSnapshot`. Prerendering therefore never
reaches the clock. The module-level cache matters — `getSnapshot` is re-read every render, and
a fresh string would loop forever.

The other sanctioned escape is **`io()`**, added in 16.3 and exported from `next/cache`. Await
it *before* the read, inside a `<Suspense>` boundary, and that point stops being prerenderable —
the shell ships the fallback and the value is produced per request:

```tsx
import { io } from "next/cache";

async function CurrentTime() {
  await io();                       // "stop prerendering here"
  return <p>{new Date().toISOString()}</p>;
}
```

In a Client Component the shape is `use(io())`; it suspends during prerender, so it needs the
boundary too. `io()` also resolves immediately inside a `use cache` scope, whereas
`connection()` **throws** there — so prefer `io()`, and reach for `connection()` only when you
genuinely need to wait for a real user request.

**The partial-prefetching twist.** It is not only the static shell that matters. During a
*runtime* prefetch, Next can resolve `cookies()`/`headers()` for the destination, so a
synchronous `Date.now()` or a synchronous database read **after** that call is still prerender
work — even inside `<Suspense>`. The fix is the same: `await io()` before the read, or before the
helper that performs it. That is why `lib/auth/dal.ts` calls `io()` at the top of
`getCurrentSession`: the session is valid only while `expires_at` is in the future, and the row
comes from a synchronous `node:sqlite` query.

Working demo: `/rendering/io` puts a frozen build stamp next to a per-request stamp, so a
refresh shows which side of the line each value is on.

The trap that remains: moving the code into a Client Component does **not** by itself fix
anything, because a Client Component's render still runs on the server during prerender. It
must be deferred (`useSyncExternalStore`, an effect, or `use(io())`), not relocated.

Same trap, other shapes: `Math.random()` for ids in a page, `crypto.randomUUID()` for keys,
`Date.now()` for cache-busters.

**Doc.** `04-functions/io.md`, `04-functions/connection.md`, `04-functions/use-cache.md`
§Constraints; React `useSyncExternalStore`

### 13.6 `next/image` has a cold-start cost

```
<img src>            browser ──→ CDN                          1 hop
<Image> (optimized)  browser ──→ your server ──→ CDN          2 hops + resize
                                 /_next/image?url=…&w=…&q=75
```

The cache key is that whole URL, including `w` and `q`, for 4 hours by default. A static image
set amortises the cold cost across every visitor; an image that changes on user action pays it
every time, for the person interacting.

That is what happened when `<img>` became `<Image>` on the featured card: it stopped reusing
the browser's copy and started a server-side transform on every change. The fix here was not to
abandon `next/image`, but to render the whole option set as thumbnails using the **same
`sizes`** as the card, so every candidate shares the card's cache entry. A different `sizes`
is a different entry and warms nothing.

**When not to optimize** — `next/image` is a default, not a rule:

| Situation | Choice | Why |
|---|---|---|
| Grid, hero, above the fold | `<Image>` + `sizes` | many views amortise the cold cost |
| Static import (`import img from './x.png'`) | `<Image>` | content-hashed, `immutable` caching |
| Image changes per interaction | thumbnails, prewarm, or `unoptimized` | cold cost is paid per interaction |
| SVG | `<img>` / `unoptimized` | already vector |
| Animated GIF | `unoptimized` | no animation-preserving output |
| Source < a few KB | `unoptimized` | overhead exceeds the saving |
| Behind auth headers | `unoptimized` | headers are not forwarded |
| Already the rendered size on a fast CDN | `<img>` is defensible | nothing left to win |

That is why `@next/next/no-img-element` is a **warning, not an error**: it means "justify
this".

**Doc.** `02-components/image.md`, `05-config/01-next-config-js/images.md`

### 13.7 Smaller things that changed

| Change | Effect |
|---|---|
| Turbopack is the default bundler | no `--turbopack` flag; `next build --webpack` opts out |
| `next dev` writes to `.next/dev` | dev and build can run concurrently |
| `next lint` removed | lint with the ESLint CLI; `next build` no longer lints |
| `experimental.ppr` / `experimental_ppr` removed | use `cacheComponents` |
| Parallel routes require `default.tsx` | the build fails without one |
| `priority` → `preload` on `<Image>` | old prop deprecated |
| `images.qualities` defaults to `[75]` | other quality values are coerced |
| `minimumCacheTTL` defaults to 4 hours | was 60 seconds |
| View Transitions need no config | flag removed in 16.3 |

**Doc.** `02-guides/upgrading/version-16.md`

---

## 14. Reading your build

```bash
npx tsc --noEmit          # types
npm run lint              # ESLint
npm run dev               # dev server → .next/dev
npm run build             # production build → .next
npm run start             # production server
```

`tsc` and `lint` **cannot** see prerender-time problems (§13.5). `npm run build` is the gate
that matters.

### An earlier build, annotated (Phase 0 snapshot)

Phase 1–2 added `/login`, `/register`, the dashboard pages, and a session read in the shared
navbar, so the current surface has more `◐` rows than this snapshot. See Appendix B for the
current expected surface.

```
┌ ◐ /                                    ← shell static, ProductDetails streams in
├ ○ /_not-found
├ ○ /about  ○ /contact  ○ /dashboard  ○ /projects    ← zero data = fully static
├ ƒ /api/students                        ← reads request.url → dynamic on every request
├ ○ /api/subjects                        ← no request input → prerendered once
├   /files/[...filePath]
│ └ ◐ /files/[...filePath]               ← awaits unknown params → params stream
├ ○ /products                            ← no Revalidate column: frozen at build
├   /products/[id]
│ └ ◐ /products/[id]                     ← same two-line shape for every dynamic route
├   /projects/view/[slug]
│ └ ◐ /projects/view/[slug]
├ ○ /revalidation              1m      1y
└ ○ /revalidation/production   1m      1h
```

| Symbol | Meaning | In your app |
|---|---|---|
| `○` Static | prerendered at build, served from cache | pages with no runtime data |
| `◐` Partial Prerender | static shell + dynamic holes streamed per request | anything with `params` or an uncached read |
| `ƒ` Dynamic | rendered on demand | `/api/students` |

Four things worth noticing:

1. **Every dynamic route shows twice.** The bare line is the route pattern; the indented `◐`
   is the prerendered entry. That duplication *is* PPR.
2. **`/products` has no `Revalidate` column, and that is the point.** Those columns come from
   `use cache` profiles. `/products` caches via `fetch(..., { cache: "force-cache" })`, so it
   reports no profile — and its list is frozen until you redeploy. §6.7's exercise fixes this.
3. **`/revalidation` shows `1m / 1y`** — `cacheLife({ revalidate: 60 })`, `expire` defaulting to
   "never" (rendered as 1y). `/revalidation/production` shows `1m / 1h` because both of its
   scopes set `expire: 3600`; the route reports the tightest values.
4. **The two `Fetching products` lines** (27 ms, then 0.95 ms) are two render passes, the second
   served from the fetch cache — the cheapest proof that `force-cache` works.

With the two `/rendering` demos in place, expect two more `○` rows: `/rendering/ssg` reporting
`30d / 1y`, and `/rendering/isr` reporting `10s / 1h`. If either shows `◐` or `ƒ` instead,
something in it reads the request — or its lifetime fell below a prerender threshold (§6.9).

### Habits worth keeping
- **Read the route table after every change.** A route you expected to be static and isn't
  tells you exactly where an uncached read leaked in.
- **`NEXT_PRIVATE_DEBUG_CACHE=1 npm run dev`** for hit/miss/revalidate logging.
- **Dev overlay Insights** for `blocking-route` and `instant` validation.
- **Navigation Inspector → Pause on navigations** to see the shell versus the holes.
- **`curl -i`** for status codes; streaming makes the visual result and the HTTP result
  different (§8.3).
- **Lighthouse in incognito** before/after an image or font change.
- **Measure performance in `npm start`, not `npm run dev`.**
- **`npm run db:checkpoint`** before opening `.data/app.db` in a SQLite viewer that ignores
  `-wal`. WAL mode keeps new rows in `.data/app.db-wal` until a checkpoint, so the main file looks
  stale; the script merges them and prints the note count.
- **Or use `SQLITE_JOURNAL_MODE=delete`** in `.env.local`: SQLite keeps one file, so every viewer
  sees each commit immediately and there is no `-wal` sidecar. `wal` (the default) is better for
  concurrency; this local single-process app does not need it. The app warns and continues in the
  current mode if a viewer holds a lock during the switch.

**The one build warning you may see.** Turbopack prints
`Dynamic filesystem access causes tracing of the whole project` and points at
`resolve(process.cwd(), process.env.DATABASE_PATH)` in `lib/db.ts`. It cannot statically scope a
runtime-configured path, so it includes every source file in the server trace. Harmless here
(`output` is not `standalone`, and SQLite creates the DB at runtime), but noisy. The warning's own
fix is a magic comment on the dynamic root:

```ts
resolve(/* turbopackIgnore: true */ process.cwd(), raw)
```

`join(process.cwd(), ".data", "app.db")` needs no comment: its suffix is a known folder, so it is
already statically scoped. If `DATABASE_PATH` ever becomes a fixed subfolder, the comment can go.

---

## 15. Coverage & what's next

Legend: **✅** demonstrated · **🟡** partially / legacy idiom · **❌** not yet

### Routing

| Feature | | Where / what to add |
|---|---|---|
| Layouts, nested layouts | ✅ | `app/layout.tsx`, `app/dashboard/layout.tsx` |
| Route groups | ✅ | `app/(main pages)/` |
| Dynamic segments | ✅ | `[id]`, `[slug]` |
| Catch-all | 🟡 | `[...filePath]`; optional `[[...filePath]]` missing |
| `loading.tsx` | ✅ | 7 files — dashboard, settings, notes, and note detail added in Phases 2–3 |
| `error.tsx` | ✅ | root, project segment, dashboard segment, notes segment |
| `global-error.tsx` | ✅ | `app/global-error.tsx` |
| `not-found.tsx` | ✅ | root + segment |
| `template.tsx` | ❌ | remounts on navigation, unlike a layout |
| Parallel routes (`@slot`) | ❌ | dashboards, split modals |
| Intercepting routes (`(.)`) | ❌ | gallery → modal with a shareable URL |
| `default.tsx` | ❌ | required per parallel slot in 16 |
| `generateStaticParams` | ✅ | `app/rendering/catalog/[id]/` (not yet on `/products/[id]`) |
| `instant` / `ensureStatic` | ❌ | validate App Shell quality |
| `proxy.ts` | ✅ | `proxy.ts` — signature-only gate for `/dashboard/*` (§17.5) |
| Multiple root layouts | ❌ | no `app/layout.tsx`; one layout per group |

### Rendering & data

| Feature | | Where |
|---|---|---|
| Static generation (SSG) | ✅ | `app/rendering/ssg/` — `use cache` + `cacheLife("max")` |
| ISR (time-based) | ✅ | `app/rendering/isr/` — `use cache` + `cacheLife({ revalidate: 10 })` |
| Request-time values (`io`) | ✅ | `app/rendering/io/` — `await io()` inside a boundary |
| `generateStaticParams` + upgrade on first visit | ✅ | `app/rendering/catalog/[id]/` — 3 URLs built, the rest built on demand |
| Async Server Components | ✅ | `ProductDetails`, `RelatedProducts` |
| Manual `<Suspense>` streaming | ✅ | `app/products/[id]/` |
| `loading.tsx` streaming | ✅ | `app/products-loading/[id]/` |
| Both layers | ✅ | `app/products-combined/[id]/` |
| Parallel fetches | ✅ | `Promise.all` in two pages |
| Request memoization | ❌ | call the same fetch twice, log once |
| Client-side data fetching (SWR/TanStack) | ❌ | `02-guides/client-side-data-fetching/` |
| `cookies()` / `headers()` | ✅ | `getOptionalUser()` / `requireUser()`; `app/layout.tsx` Suspense (§17.5) |
| `use cache` / `cacheLife` / `cacheTag` | ✅ | §6.2–6.4; notes read per user under `notes:<userId>` (§18.5) |
| `updateTag` / `revalidatePath` | ✅ | §6.5; every note mutation (§18.1) |
| `revalidateTag` (2-arg) | ❌ | skipped straight to `updateTag` |
| `refresh()` | ✅ | `app/rendering/cache-scopes/actions.ts` — cookie change, no data invalidation |
| `use cache: remote` / `: private` | ✅ | `app/rendering/cache-scopes/` — three scopes side by side (§6.11) |
| Legacy `fetch` cache options | 🟡 | `app/products/page.tsx` |
| `io()` / `connection()` / `after()` | 🟡 | `io()` in `lib/auth/dal.ts` keeps the time-based session check out of runtime prefetches (§13.5, §17.1); `connection()` and `after()` are not used |
| Draft mode | ❌ | CMS previews |

### Mutations & UI state

| Feature | | Where |
|---|---|---|
| Server Action + `<form action>` | ✅ | §7.1–7.2 |
| `useFormStatus` (incl. cross-sibling) | ✅ | §7.3 |
| Validate → write → invalidate | ✅ | `production/actions.ts`; note actions (§18.1) |
| `useActionState` | ✅ | login/register, four settings forms, note form (§17.3–17.4, §17.11, §18.3) |
| `redirect()` after mutation | ✅ | after login, register, logout, note create/update (§17.3–17.6, §18.3) |
| `useOptimistic` | ✅ | notes list delete + status toggle (§18.6) |
| Route handler `POST` + validation | ❌ | `app/api/*` is `GET` only; Phase 4 |
| `next/form` | ✅ | notes search — GET, prefetch, client navigation (§18.4) |
| URL state (`searchParams`) | ✅ | notes `?q=&status=&page=` — shareable and back-button correct (§18.4) |
| Skeletons matched to layout | ✅ | every skeleton |
| `aria-busy` / `sr-only` text | ✅ | every skeleton |
| Focus management in dialogs | ❌ | `Modal` has no trap / Escape / `aria-modal` |

### Optimization, metadata, security, delivery

| Feature | | Where |
|---|---|---|
| `next/font` (global + page-scoped) | ✅ | `layout.tsx`, `contact/page.tsx` |
| `next/image` (all four sites) | ✅ | §11.2 |
| LCP control (`loading` / `preload`) | ❌ | nothing marks an LCP image |
| `next/script` | ❌ | third-party scripts |
| `next/dynamic` / lazy loading | ❌ | `02-guides/lazy-loading.md` |
| Prefetch control | ❌ | matters now that `partialPrefetching` is on |
| View transitions | ❌ | no config needed since 16.3 |
| Static `metadata` + template | ✅ | `app/layout.tsx` |
| `generateMetadata` | ❌ | per-product titles |
| `metadataBase` / OG / sitemap / `robots.txt` | 🟡 | page-level `robots: noindex` on auth + dashboard; no `metadataBase`, OG, sitemap, or `robots.txt` yet (§10.3) |
| Auth in actions & handlers | 🟡 | settings actions and note actions re-check the session; note writes also enforce ownership (§18.7); Route Handlers arrive in Phase 4 |
| `server-only` + data access layer | ✅ | `lib/auth/dal.ts`, `lib/db.ts`, `lib/dashboard/data.ts`, `lib/notes/data.ts` (§17.2, §18.2) |
| Rate limiting | ✅ | `lib/auth/rate-limit.ts` — login, register, re-auth, and 10 writes/minute per user (§17.9, §17.11, §18.8) |
| Session revocation | ✅ | logout deletes one row; “sign out other devices” + password change delete the rest (§17.11) |
| Re-authentication for sensitive changes | ✅ | email, password, delete account require the current password; name does not (§17.11) |
| Password hashing (scrypt) | ✅ | `lib/auth/password.ts` (§17.7) |
| `taint` API | ❌ | prevent leaking server values |
| Env vars (`NEXT_PUBLIC_` split) | 🟡 | server-only `.env.local`: `SESSION_SECRET`, `DATABASE_PATH`, `COOKIE_SECURE`; no `NEXT_PUBLIC_` value yet |
| CSP | ❌ | `02-guides/content-security-policy.md` |
| Vitest / Playwright | ❌ | `02-guides/testing/` |
| `instrumentation.ts` | ❌ | tracing hooks |
| CI / Docker / self-host caching | ❌ | `02-guides/self-hosting.md` |

### The short list, in payoff order

1. **`generateStaticParams`** on `/products/[id]` and `/projects/view/[slug]` — the pattern is
   demonstrated at `/rendering/catalog/[id]` (§6.10), just not applied to those routes yet.
   Known params become build-time routes, the nav stops suspending for them, and 404s can be
   real.
2. **Fix the two live behaviours**: `/files` alone 404s (use `[[...filePath]]`), and
   `app/products/page.tsx` should move to `use cache` so the list is not frozen forever.
3. **`useActionState`** on the picker: the auth forms now demonstrate it (§17.3–17.4); the picker
   still throws instead of returning field errors.
4. **`generateMetadata` + `metadataBase`** on products — small diff, visible payoff.
5. **Per-action authorization** — the proxy + DAL gate pages (§17.5), the settings actions
   re-check the session and re-verify the password for sensitive changes (§17.11), and the note
   actions now prove ownership with `WHERE … AND user_id = ?` plus a `changes` check (§18.7). The
   remaining proof is a Route Handler, in Phase 4.
6. **Tests**: one Vitest file, one Playwright file asserting stream order.
7. **Parallel + intercepting routes** in the dashboard — hardest topic, do it last.

---

## 16. Cheat sheet

**Components**

- Server by default; `"use client"` at the leaves; `children` keeps server content server-built.
- Server: `await`, DB, secrets. Client: hooks, events, browser APIs.

**Data & caching**

- `use cache` + `cacheLife` + `cacheTag` to cache; uncached is the default.
- `updateTag` = read-your-own-writes. `revalidateTag(tag, profile)` = stale-while-revalidate.
  `revalidatePath` = whole route. `refresh()` = router only.
- Cache keys include arguments, captured variables, `w`, and `q`.
- Never read `cookies`/`headers`/`searchParams` inside `use cache`.

**Boundaries**

- Uncached `await` → must be under `<Suspense>` or the route blocks.
- `loading.tsx` = whole segment. Inner `<Suspense>` = per section.
- `error.tsx` catches the segment below its own layout; `global-error` catches the root layout.
- `notFound()` after streaming starts is HTTP 200 with `noindex`.
- `retry()` re-fetches; `reset()` only clears.

**API**

- `params` and `searchParams` are Promises. So are `cookies()` and `headers()`.
- `useActionState` gives inline errors; the action signature is `(prevState, formData)`.
- `useFormStatus` reads the nearest ancestor form — the reason the panel is one form.
- Route handlers: `request.nextUrl.searchParams`; never call your own handler from a component.

**Auth**

- Session = a DB row; cookie = `token.signature`; the DB stores `sha256(token)`.
- `proxy.ts` checks the signature only. The DAL checks the row and expiry. Actions re-check.
- `cookies()` reads in render; `set`/`delete` only in Server Actions or Route Handlers.
- scrypt parameters live inside the hash; dummy verify for unknown emails; generic login errors.
- `next` must be a local path; logout is POST-only; the session rotates on login.
- Local `npm start` uses `COOKIE_SECURE=false`; production should use `Secure` and prefer
  `__Host-session`.

**Assets**

- `next/font` on `<html>`; `next/image` with `sizes` and `fill`; `preload` not `priority`.
- Match `sizes` when prewarming, or it is a different cache entry.

**Version 16**

- No `dynamic` / `revalidate` / `fetchCache` / `dynamicParams` under Cache Components.
- `middleware.ts` → `proxy.ts`; `next lint` → `eslint`.
- Time, randomness, and crypto are I/O during prerender — defer with `await io()` inside a
  boundary, or capture them in a `use cache` scope.

---

## 17. Authentication & sessions

Authentication is a chain, not a single file. This section follows that chain from the browser
to SQLite and back. Phase numbers below refer to `PLAN-CRUD-AUTH.md`.

- §17.1 is the model. Read this first.
- §17.2 is the file map.
- §17.3–17.6 are the four flows: register, login, protected page, logout.
- §17.7–17.9 are the rules behind the flows.
- §17.10 is what to run and what to look at.
- §17.11 is the settings area: re-authentication, session revocation, and account deletion.

### 17.1 The model: one cookie, two checks

**What it is.** A **session** is a row in the `sessions` table. The browser holds a random
`token` and an HMAC `signature` in one httpOnly cookie. The database stores only
`sha256(token)` — never the token itself.

```
Browser cookie:  session = <token>.<signature>
SQLite row:      sessions.id = sha256(<token>)
```

There are two checks, and they answer different questions:

| Check | Where | Question | Cost |
|---|---|---|---|
| Signature | `proxy.ts` | “Was this cookie tampered with?” | One HMAC, no DB |
| Session row | `lib/auth/dal.ts` | “Is this session still valid, and whose is it?” | One indexed lookup |

The proxy is **optimistic**. It runs before rendering and on prefetches, so it must stay cheap.
The DAL is **authoritative**. It sees expiry and revocation. A signature-valid cookie whose
session row was deleted gets past the proxy and is stopped by the DAL.

**In your code.** `lib/auth/token.ts`, `lib/auth/session.ts`, `lib/auth/dal.ts`, `proxy.ts`.

**Tips**

- Keep the proxy database-free. It runs far more often than a page render.
- Keep the DAL strict. It is the only layer that knows a session was revoked.
- A page, a layout, and an action are three different entry points. Each one that touches user
  data must check for itself.
- The session row check reads the clock (`expires_at` vs now), so `getCurrentSession()` starts
  with `await io()`. During a runtime prefetch `cookies()` can resolve, and the `Date.now()` +
  synchronous SQLite read after it would be captured into prefetched output; `io()` suspends the
  prerender so the check happens only for a real request (§13.5).

**Gotchas**

- A layout that hides a page does not stop the page or an action from running. Layouts are not
  a security boundary.
- A valid signature is not proof of a valid session. The row is.
- Don’t redirect signed-in users away from `/login` in the proxy. That is where a
  signature-valid/revoked cookie starts a redirect loop.

**Doc.** `03-api-reference/03-file-conventions/proxy.md`,
`02-guides/authentication-with-cache-components.md`

### 17.2 The files, in one table

| File | What it owns |
|---|---|
| `lib/db.ts` | Lazy SQLite connection, PRAGMAs, `user_version` migration, the three tables. |
| `lib/validation.ts` | Zod rules: email trimmed/lower-cased, name trimmed, **password never trimmed**. Registration/login + the four settings schemas. Turns issues into field errors. |
| `lib/auth/password.ts` | scrypt hashing, verification, and `dummyVerify()` for unknown emails. |
| `lib/auth/token.ts` | Token creation, HMAC signing, timing-safe verification, `SESSION_COOKIE`. No `server-only` because the proxy imports it. |
| `lib/auth/session.ts` | Session row insert/read/delete, cookie set/clear, expiry, cleanup, `listSessionsForUser` (DTO, no ids). |
| `lib/auth/users.ts` | User queries, the registration transaction, unique-email detection, profile writes, password+revoke transaction, cascade delete. |
| `lib/auth/dal.ts` | The only “cookie → user” path. `getCurrentUser`, `getOptionalUser`, `requireUser`, `requireSession`, `getCurrentSession`. Starts with `io()` because the session check compares `expires_at` with the clock. |
| `lib/auth/rate-limit.ts` | In-memory fixed windows for login, registration, and re-authentication. |
| `lib/auth/next-path.ts` | Validates `?next=` and rejects external URLs. |
| `lib/auth/form-state.ts` | The shape `useActionState` carries for auth; never contains a password. |
| `lib/auth/actions.ts` | `registerAction`, `loginAction`, `logoutAction`. |
| `lib/dashboard/data.ts` | The overview read: member-since plus three note counts, one query. |
| `lib/format.ts` | `Intl` date/date-time formatting for the dashboard (locale pinned). |
| `proxy.ts` | Signature-only gate for `/dashboard/*`. |
| `app/(auth)/` | Login/register pages, forms, shared card layout. |
| `app/dashboard/settings/` | Page, `actions.ts`, four forms, sessions panel, section card, loading skeleton. |
| `components/dashboard/` | Sidebar shell (server) for the dashboard layout. |
| `components/auth/` | Field (controlled or uncontrolled), message (error/info/success), pending button, skeleton. |
| `components/nav/` | User-aware navbar, account menu, demo menu. |

### 17.3 Registration, step by step

**What it is.** A Server Action that turns a form into a user row, a session row, and a cookie.

**In your code.** `app/(auth)/register/RegisterForm.tsx`, `lib/auth/actions.ts`,
`lib/auth/users.ts`.

**The flow**

```text
RegisterForm
  POST /register (Server Action)
    1. read FormData strings
    2. registerSchema: name, email, password, confirm
    3. invalid → return { errors, values, message }     (no throw)
    4. rate limit: 5 registrations / 10 min per IP
    5. pre-check email
    6. hashPassword(password)          ← await, about 300 ms
    7. randomUUID() + buildSession()   ← token, sha256(token), expiry
    8. getUserAgent()
    9. delete any previous session row
   10. BEGIN IMMEDIATE
         INSERT users
         INSERT sessions
       COMMIT                          ← no await inside
   11. setSessionCookie(token.signature)
   12. redirect(next)
```

**What the database gets**

```sql
users:    id, email, name, password_hash, created_at, updated_at
sessions: id = sha256(token), user_id, created_at, expires_at, user_agent, last_seen_at
notes:    still empty
```

**Tips**

- Hash before `BEGIN`. The transaction contains only synchronous statements.
- Set the cookie before `redirect()`. The redirect response then carries `Set-Cookie`.
- The unique index on `users.email` is the race-safe check; the pre-check is only for a nicer
  message.

**Gotchas**

- `await` between `BEGIN` and `COMMIT` lets another request join your transaction. Hash and
  read headers first.
- If the session insert fails, the user insert must roll back; that is why both are in one
  transaction.
- If `setSessionCookie` fails after the commit, the account exists and the user can log in. The
  session row is harmless.
- Registration auto-logs-in. There is no email verification in Phase 1.

**Doc.** `02-guides/forms.md`, `02-guides/server-actions.md`, `03-api-reference/04-functions/cookies.md`

### 17.4 Login, step by step

**What it is.** A Server Action that verifies a password, rotates the session, and sends the
user to `next`.

**In your code.** `app/(auth)/login/LoginForm.tsx`, `lib/auth/actions.ts`.

**The flow**

```text
LoginForm
  POST /login (Server Action)
    1. loginSchema: email trimmed/lower-cased, password not trimmed
    2. rate limit: IP 5/10 min + email 20/hour
    3. findUserByEmail
    4. no user → dummyVerify(password) → generic error
    5. user → verifyPassword(stored hash)
    6. wrong → generic error
    7. delete the previous session row      ← rotation
    8. cleanupExpiredSessions()
    9. createSession: build, insert, set cookie
   10. redirect(next)
```

**Why the dummy verify.** Without it, an unknown email returns immediately while a real email
with a wrong password spends ~300 ms in scrypt. That difference tells an attacker which emails
exist. `dummyVerify()` spends the same time with a random salt.

**Why the errors are generic.** “Invalid email or password” never says which half was wrong.
Registration is the deliberate exception: it says when an email is already taken, because that
is the useful UX at sign-up.

**Tips**

- Rate-limit before the database lookup and before scrypt. That is what protects the CPU.
- Delete the old session *before* creating the new one. That is session rotation.
- `cleanupExpiredSessions()` is a cheap `DELETE`; it keeps the table from growing forever.

**Gotchas**

- If you return a different message for “no user” and “wrong password”, the generic error is
  wasted.
- If you skip rotation, a session that existed before login survives it.
- The limiter is in memory. Restarting `npm start` clears it.

**Doc.** `02-guides/authentication.md`, `02-guides/authentication-with-cache-components.md`,
`03-api-reference/04-functions/cookies.md`

### 17.5 Protected pages: proxy + DAL

**What it is.** Two checks with different jobs, plus a third check in every mutation.

**In your code.** `proxy.ts`, `lib/auth/dal.ts`, `app/dashboard/page.tsx`,
`app/dashboard/settings/page.tsx`.

**The request flow**

```text
GET /dashboard/settings
  proxy.ts
    read request.cookies.get("session")
    verifySessionCookie → HMAC only
    invalid/missing → 307 /login?next=%2Fdashboard%2Fsettings
    valid → next()

  root layout
    <Suspense><NavbarWithUser/></Suspense>   ← optional user hole

  dashboard page
    <Suspense><SettingsContent/></Suspense>
      requireUser()
        cookie → verify → sha256 → SELECT session JOIN user
        no row / expired → redirect("/login")
        valid → render
```

**Why both**

- The proxy catches the common “no cookie” case before any rendering.
- The DAL catches revocation and expiry, which the proxy cannot see without a DB query.
- The page calls `requireUser()` itself because a layout check does not stop the page from
  rendering.

**Tips**

- `getOptionalUser()` is for the navbar: it catches DB errors and treats the visitor as signed
  out, so a public page still renders.
- `requireUser()` is for protected pages: it must not swallow errors. A broken DB should fail
  loudly, not look like “signed out”.
- `getSessionUser()` is the nullable variant for Route Handlers (Phase 4).

**Gotchas**

- A signature-valid cookie with a revoked row passes the proxy and is stopped by the DAL. That
  is the intended split.
- The login page is intentionally not redirected away by the proxy; otherwise the revoked-cookie
  case loops.
- `requireUser()` redirects to `/login` without `next`; the richer `next` comes from the proxy.

**Doc.** `02-guides/authentication.md` §Authorization, `03-api-reference/03-file-conventions/proxy.md`

### 17.6 Logout and revocation

**What it is.** A POST-only Server Action that deletes the session row and clears the cookie.

**In your code.** `components/nav/UserMenu.tsx`, `lib/auth/actions.ts`,
`lib/auth/session.ts`.

**The flow**

```text
User menu → <form action={logoutAction}> (POST)
  read cookie token
  verify signature
  DELETE FROM sessions WHERE id = sha256(token)
  cookies().delete("session")
  redirect("/login")
```

**Why POST.** A GET logout can be triggered by a prefetch, an image tag, or a link preview. The
user would be signed out by loading a page.

**Tips**

- Deleting the row is what makes the old cookie useless. Clearing the cookie alone would leave a
  valid session behind.
- The menu form is a real `<form>`; it works before hydration.

**Gotchas**

- Do not put logout in a `<Link>` or an `<img>`.
- If the DB delete fails, the action throws and the cookie is not cleared. That is better than
  claiming success while the session is still live.

**Doc.** `02-guides/data-security.md` §Avoiding side-effects during rendering

### 17.7 Passwords: scrypt, salt, and the dummy verify

**What it is.** A deliberately slow, memory-hard hash. The parameters live inside the stored
string so they can be raised later.

**In your code.** `lib/auth/password.ts`.

```text
scrypt$131072$8$1$<salt-base64url>$<hash-base64url>
   │      │    │ │
   │      │    │ └─ p (parallelization)
   │      │    └─── r (block size)
   │      └──────── N (CPU/memory cost, 2^17)
   └─────────────── algorithm
```

**Tips**

- Each password gets a fresh 16-byte salt. Two users with the same password get different
  hashes.
- `verifyPassword()` parses the stored parameters, so an old hash still verifies after a cost
  increase.
- `timingSafeEqual` compares the derived key and the stored hash.
- Never trim a password; spaces are valid characters. Trim email and name only.

**Gotchas**

- A plain SHA-256 is the wrong tool: it is fast, which is exactly what an attacker wants.
- `N=131072` uses 128 MB per hash and takes ~300 ms here. On a small machine, `N=65536` (64 MB)
  is the documented fallback; the stored parameters make the switch safe.
- Scrypt runs on Node’s background worker pool (libuv). Many concurrent logins can queue; that is
  another reason for the rate limit.

**Doc.** `02-guides/authentication.md` §Session Management, `02-guides/data-security.md`

### 17.8 The cookie: flags, token format, and hashing

**What it is.** One httpOnly cookie named `session`, containing `token.signature`.

**In your code.** `lib/auth/token.ts`, `lib/auth/session.ts`.

| Flag | Value | Why |
|---|---|---|
| `httpOnly` | true | JavaScript cannot read the token. |
| `secure` | true in production | The cookie stays off plain HTTP. `.env.local` sets `COOKIE_SECURE=false` for local `npm start`. |
| `sameSite` | `lax` | Cross-site POSTs do not carry it; normal links still work. |
| `path` | `/` | One app, one cookie. |
| `maxAge` | 30 days | The cookie and the row expire together. |

**The token.** 32 random bytes, base64url, 43 characters. The signature is HMAC-SHA256 over the
token, also 43 characters. The cookie is 87 characters.

**Why the DB stores a hash.** `sessions.id = sha256(token)`. If the database leaks, the attacker
gets hashes, not working cookies. The signature is a separate check: it proves the cookie was
issued by this app.

**Tips**

- Rotate on login and delete on logout. The row is the revocable part.
- Use `__Host-session` in production (`Secure`, `Path=/`, no `Domain`) if you want the strongest
  cookie scoping; local HTTP checks are easier with the plain name.
- `getSessionTokenFromCookies()` verifies the signature and returns the token. It does not check
  expiry; the DAL does.

**Gotchas**

- A cookie is not encrypted. Never put a password, email, or role in it.
- `Secure` cookies on `http://localhost` depend on the browser; that is why `.env.local` has the
  local override.
- The cookie name lives in one constant (`SESSION_COOKIE`).

**Doc.** `03-api-reference/04-functions/cookies.md`, `02-guides/authentication.md` §Stateless
Sessions

### 17.9 Safe `next`, rate limits, and enumeration

**What it is.** Three small rules that stop three common auth bugs.

**In your code.** `lib/auth/next-path.ts`, `lib/auth/rate-limit.ts`,
`lib/auth/actions.ts`.

**Safe `next`.** After login, `?next=` is where the user goes. An attacker can set it to their
site. `safeNextPath()` accepts only:

- a path that starts with `/`,
- not `//host` (protocol-relative),
- no backslash,
- same origin after `new URL(..., "http://localhost")`,
- and it decodes once and re-checks the same rules.

Anything else becomes `/dashboard`. The page validates it for rendering; the action validates
it again because a hidden input is user-controlled.

**Rate limits.** In-memory fixed windows:

| Action | Limit |
|---|---|
| Login by IP | 5 attempts / 10 min |
| Login by email | 20 / hour |
| Registration by IP | 5 / 10 min |
| Re-authentication | 5 / min (Phase 2) |

The limits are per process and reset on restart. Production needs Redis or the host’s limiter.

**Enumeration.** Login is generic. Registration says an email is taken; that is a deliberate
trade-off. The dummy verify equalizes timing for unknown emails.

**Tips**

- Validate `next` in both places. The page value is for the form; the action value is the
  security boundary.
- Rate-limit before scrypt and before the DB lookup.
- Test with a reserved domain such as `https://attacker.invalid`; `.invalid` never resolves.

**Gotchas**

- A rate limiter keyed only by email lets an attacker lock a victim out; keep a higher email
  bucket and a lower IP bucket.
- In local development every request shares the `"local"` IP bucket. If you lock yourself out,
  restart the server.
- Do not log the `next` value with the token; keep logs free of cookies.

**Doc.** `02-guides/backend-for-frontend.md` §Rate limiting,
`02-guides/authentication.md` §Optimistic checks with Proxy

### 17.10 Try it: watch the chain

1. Stop `npm start`, run `npm run build`, then `npm start`.
2. Open `/register`; create a user. The response redirects to `/dashboard` and the navbar shows
   the name.
3. DevTools → Application → Cookies → `session`. Check `HttpOnly`, `SameSite=Lax`, and the
   expiry. Locally `Secure` is off because `.env.local` sets `COOKIE_SECURE=false`.
4. Open a private window and visit `/dashboard`. The proxy redirects to
   `/login?next=%2Fdashboard`.
5. Sign in with a wrong password; the error is generic. Sign in correctly; you return to the
   dashboard.
6. Visit `/dashboard/settings` signed out. After login you should land on settings, because
   `next` was preserved.
7. Try `/login?next=//attacker.invalid`. After login you should land on `/dashboard`; the
   external value is rejected.
8. Click the account menu → Sign out. `/dashboard` redirects again.
9. Inspect the rows:

```bash
sqlite3 -readonly -header -box .data/app.db \
  "select id, email, name, datetime(created_at/1000,'unixepoch') as created from users;"
sqlite3 -readonly -header -box .data/app.db \
  "select id, user_id, datetime(expires_at/1000,'unixepoch') as expires from sessions;"
```

`sessions.id` is 64 hex characters, not the cookie token. That is the point.

**Expected build surface.** The root navbar reads the optional session inside `<Suspense>`, so
every page has one dynamic hole. Expect `◐` on pages that used to be `○`; the shell is still
static. `/dashboard` and `/dashboard/settings` now also have their own sidebar/session reads and
`loading.tsx` fallbacks.

### 17.11 Settings: re-authentication, revocation, and cascade delete

**What it is.** The authenticated area's mutations. A page check is not enough here: each Server
Action is a POST endpoint of its own, so each one re-reads the session and re-verifies the
password when the change is sensitive.

**In your code.** `app/dashboard/settings/` (`page.tsx`, `actions.ts`, the four forms,
`SessionsPanel.tsx`), `lib/auth/users.ts`, `lib/auth/session.ts`, `lib/dashboard/data.ts`.

**Which change needs which proof**

| Change | Current password? | Why |
|---|---|---|
| Name | No | Cosmetic; it grants nothing |
| Email | Yes | The email is the login key and the password-reset destination |
| Password | Yes | Proves the person at the keyboard, not just the cookie |
| Delete account | Yes + typed `DELETE` | Irreversible and cascades |

The three sensitive actions share **one** re-auth rate limit (`consumeReauthLimit`, 5/minute per
user). Without it, a stolen session could sit there guessing the current password.

**Password change, in order**

```text
requireSession()                 ← session + user, not the form
zod: current + new + confirm
rate limit (5/min)
findUserById + verifyPassword    ← awaits scrypt
hashPassword(new)                ← awaits scrypt
BEGIN IMMEDIATE
  UPDATE users SET password_hash = ?
  DELETE FROM sessions WHERE user_id = ? AND id <> current
COMMIT
refresh()                        ← re-render the current route
```

The two `await`s happen **before** `BEGIN`. `DatabaseSync` is synchronous, but an `await` yields
the event loop, and every request shares one connection: another request's write could join this
transaction. The transaction itself contains only synchronous SQL.

**Sessions panel.** `listSessionsForUser(userId, currentSessionId)` returns a DTO:
`createdAt`, `lastSeenAt`, `userAgent`, `isCurrent`. No token, no session id, no user id. The page
marks "This device" and offers one button: `revokeOtherSessionsAction`, which deletes every row
except the current one. `last_seen_at` is written by `touchSession` on mutations — never during a
render, which would make a GET write to the database.

**Delete account.** `DELETE FROM users WHERE id = ?` relies on `ON DELETE CASCADE` to remove
sessions and notes. `PRAGMA foreign_keys = ON` is per connection and is set in `getDb()`; without
it the delete would silently orphan rows. Then:

```text
deleteUser(userId)
clearSessionCookie()
redirect("/")
```

There is deliberately no `refresh()` or `updateTag()`: either would schedule a render of a route
that calls `requireSession()` for a user who no longer exists.

**Why `refresh()` and not `revalidatePath()`.** The settings data (user row, session list) is
uncached request-time data, not cached output. `refresh()` reruns the current route's dynamic
work without touching the cache. `revalidatePath()` would also purge cached pages that have
nothing to do with this change. Use `revalidatePath`/`updateTag` when a `use cache` entry is
actually stale (Phase 3).

**Forms without effects.** The settings forms are uncontrolled (`defaultValue`) and their action
returns `resetKey` only on success. The form is `key={state.resetKey}`: a success remounts it, so
the password inputs return to empty and the new name/email appears; an error keeps the same key.
The action copies the previous key forward on failure — otherwise a failure after a success would
remount and wipe the form. No `useEffect`, no `set-state-in-effect` lint error.

React 19 also requests a **native form reset** whenever a function action is submitted. That would
clear uncontrolled fields mid-submit, including password fields after a wrong current password.
Each settings form cancels it with `onReset={(event) => event.preventDefault()}`, so the keyed
remount on success is the only thing that clears inputs. This is deliberate: a form that clears
itself on every submit looks like it lost the data.

**Try it**

1. Sign in twice: one normal window, one private window, same account.
2. Open `/dashboard/settings`. Both sessions are listed; one says “This device”. The user agent is
   the raw request header, truncated and escaped.
3. Change the name. The success message appears, the navbar shows the new name, and a reload
   keeps it.
4. Change the email with a wrong current password: the server rejects it. With the right one it
   saves. Sign out and back in with the new address.
5. Change the password. Reload `/dashboard` in the other window: its session row was deleted, so
   the proxy lets the signed cookie through but `requireUser()` redirects to `/login`.
6. Delete the account (password + `DELETE`). You land on `/` signed out; the old cookie no longer
   corresponds to a row.

**Tips**

- Every action checks `requireSession()` itself. Hiding a form is not authorization.
- The current password check uses the stored hash (`findUserById`), never a password sent from
  the client.
- `keepFormState()` is not exported: a `"use server"` module may only export async functions.
- The session list shows a friendly label parsed from the user agent, then the raw string in a
  `<p>`; React escapes it, and `lib/auth/session.ts` already caps it at 200 characters.

**Gotchas**

- `redirect()` throws. Never put it inside `try/catch` or the catch will swallow the navigation.
- Do not `touchSession()` during a page render. Render must stay read-only; a GET that writes is
  both surprising and a race.
- “Sign out other devices” must keep the current session row, or the user signs themselves out.
- Deleting the user before clearing the cookie leaves the browser holding a cookie whose session
  row is gone; it is rejected on the next request, but clearing it is the honest cleanup.
- `refresh()` is Server-Action-only. From a Route Handler use `revalidatePath`/`revalidateTag`.
- If a root-layout value ever stays stale after a mutation, the heavier lever is
  `revalidatePath("/", "layout")`; it also clears client-cached pages, so prefer `refresh()` while
  the change only affects request-time reads.

**Doc.** `03-api-reference/04-functions/refresh.md`, `03-api-reference/03-file-conventions/error.md`,
`03-api-reference/03-file-conventions/loading.md`, `03-api-reference/03-file-conventions/layout.md`,
`02-guides/forms.md`, `02-guides/authentication.md`,
`02-guides/authentication-with-cache-components.md`, `02-guides/data-security.md`

**What is not here yet.** Route Handlers and the third-party CRUD are Phase 4; notes CRUD is
built and covered in §18. Email verification, password reset, roles, and 2FA are not in v1.

---

## 18. CRUD end to end: notes

Phase 3 is the canonical server-first CRUD: a form posts to a Server Action, the action writes
SQLite, one cache tag expires, and the list re-renders with the user's own change. Phase 4 repeats
the same problem over HTTP against a remote API; §18.10 is the comparison.

- §18.1 is the write path in one picture.
- §18.2 is the file map.
- §18.3–18.6 are create, list, cache, and optimistic UI.
- §18.7–18.8 are ownership and the traps.
- §18.9 is what to run.

### 18.1 One write, in order

```text
<form action={createNoteAction}>          ← or next/form for search (a GET)
  requireSession()                        ← an action is a POST endpoint; check again
  zod                                     ← FormData is all strings
  consumeWriteLimit(userId)               ← 10 writes/minute
  INSERT/UPDATE/DELETE … WHERE user_id = ? ← ownership is in the SQL
  updateTag(`notes:${userId}`)            ← read-your-own-writes
  touchSession(sessionId)                 ← last_seen_at, on mutations only
  redirect(`/dashboard/notes/${id}`)      ← or return { ok } / field errors
```

`updateTag` comes **before** `redirect` because `redirect()` throws: anything after it never
runs. The tag must be expired before the browser asks for the page that reads it.

Authorization happens twice on purpose: `proxy.ts` checks the cookie signature, `requireSession()`
checks the row. Neither protects the action — the action protects itself.

### 18.2 The files

| File | What it owns |
|---|---|
| `lib/notes/types.ts` | `NoteDto`, `NoteListItem`, status types. No DB, no `server-only`, so Client Components can import the types. |
| `lib/notes/query.ts` | `PAGE_SIZE`, `parseNotesQuery()` (clamps every URL value), `notesHref()` (shareable links), `pageRange()`. |
| `lib/notes/data.ts` | `"use cache"` reads: one page of notes + the detail row. Tagged per user. |
| `lib/notes/mutations.ts` | Synchronous inserts/updates/deletes. Every `WHERE` includes `user_id`; each returns `changes`. |
| `lib/notes/actions.ts` | `"use server"`: create, update, delete, toggle. Re-checks the session and the write limit. |
| `lib/notes/form-state.ts` | The `useActionState` shape; never a `user_id`. |
| `app/dashboard/notes/page.tsx` | The list: static header, `<Suspense>` around the search-dependent part. |
| `NotesSearch.tsx` | `next/form` + status links; the URL is the state. |
| `NoteList.tsx` | `"use client"`: optimistic delete and status toggle. |
| `NoteForm.tsx` | `"use client"`: one form for create and edit, with a hidden id. |
| `new/`, `[id]/`, `[id]/edit/` | Create, read, update pages; each reads `params`/`searchParams` inside Suspense. |
| `loading.tsx`, `error.tsx`, `[id]/not-found.tsx` | The segment boundaries. |

### 18.3 Create: form, action, redirect

The form is a Client Component so it can use `useActionState` and show field errors. The action is
the same function in both worlds: a POST endpoint for React, plain HTML form submission without
JavaScript.

```tsx
const [state, formAction] = useActionState(createNoteAction, INITIAL_NOTE_FORM_STATE);
<form action={formAction} onReset={(event) => event.preventDefault()}>
  <Field name="title" defaultValue={state.values?.title} error={state.errors?.title?.[0]} />
  <SubmitButton label="Create note" pendingLabel="Creating…" />
</form>
```

On success the action calls `redirect()`, so the form never needs a success state. On a validation
error it returns `{ errors, message, values }`: `values` is what the user typed, never anything
from another row. The client inputs are uncontrolled, and `onReset` cancels React's automatic
reset on submit (the same trap as §17.11), so a failed submission keeps its text.

`SubmitButton` sits *inside* the form; `useFormStatus` reads the nearest parent form, which is why
a pending button in a sibling component does nothing.

### 18.4 The list: the URL is the state

`/dashboard/notes?q=sql&status=draft&page=2` is the whole view. That makes it shareable, makes the
back button correct, and means no client-side filter state to get out of sync.

- `searchParams` is a `Promise` (Next 16) and a request-time API. Reading it at the top of the page
  would block the shell, so it is read inside the `<Suspense>` child.
- `parseNotesQuery()` clamps before anything else: `q` is trimmed and cut to 100 characters,
  `status` must be `all`/`draft`/`published`, `page` is a positive integer. Junk cannot reach SQL or
  a cache key.
- **`next/form`** with a string `action` is a GET form that prefetches the destination and
  navigates on the client. The search form submits `q`; a hidden `status` input keeps the active
  filter.
- **Status filters** are links (`notesHref({ q, status })`), so they preserve the search and reset
  the page.
- **Pagination** is two links that preserve `q` and `status`. The page is clamped to
  `1..pageCount`, so `?page=99` renders the last real page instead of an empty screen.
- **Empty states** distinguish "no notes yet" (offer create) from "no matches" (offer clear).

SQL for the search: `title LIKE ? ESCAPE '\' OR body LIKE ? ESCAPE '\'`, with `%` and `_` escaped
in the parameter. Without the escape, searching `50%` would match everything. Sort is
`updated_at DESC, id DESC` so pagination is stable when two notes share a timestamp.

### 18.5 Cache: one tag per user

```ts
export async function getNotesPage(query: NotesQuery) {
  const user = await requireUser();          // cookies() lives here
  return getNotesPageForUser(user.id, query); // the cached half
}

async function getNotesPageForUser(userId: string, query: NotesQuery) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`notes:${userId}`);
  // SELECT … WHERE user_id = ?
}
```

Three rules make this safe:

1. **`cookies()` cannot be inside `"use cache"`.** The exported wrapper reads the session and passes
   the id in; the id is part of the cache key, so one user can never receive another user's cached
   list.
2. **Every read uses the same tag.** The list, the detail row, and the dashboard's next read all
   become stale together when a write calls `updateTag` with `notes:<userId>`.
3. **Tags hold a stable id, never a secret.** No email, token, or search term in a tag: tags are
   stored as plain text and can appear in logs.

`cacheLife("minutes")` bounds how long an abandoned search result lives. Every distinct
`q`/`status`/`page` combination is a cache entry, so a public search box with arbitrary terms would
grow the cache. Here `q` is capped, the page is bounded, and minutes is short. A production app
with heavy search would cache one user's notes and filter/paginate in memory instead.

The dashboard overview is deliberately **not** cached: one cheap `COUNT` on request is simpler than
invalidating a second cache entry, and the plan only asks that the counts update on the next visit.

### 18.6 Optimistic delete and status toggle

`useOptimistic` takes the server data and a reducer. The optimistic value is shown immediately and
is discarded automatically when the transition ends, so a failure rolls back with no manual
undo.

```tsx
const [optimisticNotes, applyOptimistic] = useOptimistic(notes, (state, action) =>
  action.type === "delete"
    ? state.filter((note) => note.id !== action.id)
    : state.map((note) => (note.id === action.id ? { ...note, status: action.status } : note)),
);

function handleDelete(note) {
  startTransition(async () => {
    applyOptimistic({ type: "delete", id: note.id });
    const result = await deleteNoteAction(note.id);
    setMessage(result.ok ? null : result.message);
  });
}
```

- The action returns `{ ok: true }` or `{ ok: false, message }`. It **never throws for a handled
  failure**: a throw would skip the rollback and show the error boundary.
- `updateTag` in the action re-renders the route in the same response, so the new server list
  arrives while the optimistic value is still on screen; the transition then swaps to the truth.
- `useTransition`'s `isPending` disables the row buttons during the round trip.
- `window.confirm` guards the delete. It is a browser dialog, not a custom modal, so it needs no
  focus trap.
- The badge and the toggle label read from the **optimistic** note, which is why they flip
  instantly.

### 18.7 Ownership, 404, and the status code

Every user-data query includes `user_id`: selects, updates, deletes. A mutation checks
`changes`; zero means "deleted, or not yours". The action returns a handled message; the read path
calls `notFound()`.

Another user's note id gets the **same 404** as a note that never existed. A 403 would confirm the
row exists, which is the leak. Because the page streams, that `notFound()` usually runs after the
response started: the UI is the 404 and the HTTP status is **200 with `noindex`**. That is the
documented trade-off (§8.3), not a bug.

The delete/status actions take a string id from the client. They validate it with `z.uuid()` and
then rely on the SQL condition; the id is data, never a permission.

### 18.8 Gotchas

- **The write limit is real.** Ten writes per minute per user. Rapid manual toggling will hit it;
  the message says how long to wait. Production would move this to Redis.
- **`updateTag` is Server-Action-only.** Route Handlers use `revalidateTag`; a client component
  cannot call either.
- **`updateTag` also clears the client's prefetched routes and back/forward data** for the current
  route, not just the tag. That is the price of read-your-own-writes. `revalidateTag(tag, "max")`
  would skip the immediate re-render but could show stale data.
- **Do not format dates in the client list.** The server passes `updatedAtLabel`; formatting in the
  browser with a different time zone would cause a hydration mismatch.
- **Do not store the optimistic list in `useState`.** `useOptimistic` + the server prop is the
  rollback mechanism.
- **`use cache` is not a session cache.** Never put a user id, email, or token in the key's place;
  pass the id as an argument so it is automatically part of the key.
- **`searchParams` is user input.** Clamp it before it reaches SQL or a cache key; `page` in
  particular would otherwise create unbounded cache entries.
- **Render the body as text.** `whitespace-pre-wrap` keeps line breaks; `dangerouslySetInnerHTML`
  would turn a note into an XSS vector.

### 18.9 Try it

1. Sign in and open `/dashboard/notes`. Create a note; you land on its detail page.
2. Return to the list. The note is there immediately (the tag was expired before the redirect).
3. Search for a word and copy the URL into a new tab. Same view. Change the status filter; the
   search is preserved.
4. Publish a note. The badge flips before the server answers; a reload confirms it persisted.
5. Delete a note. The row disappears at once. Throttle the network before the action resolves and
   the row returns with an error message — that is the rollback.
6. Sign in as a second user and open the first user's note id. You get the 404 UI.
7. Inspect the cache: `NEXT_PRIVATE_DEBUG_CACHE=1 npm run dev` logs the tag hits and the
   `updateTag`-driven miss.

### 18.10 What Phase 4 changes

| | Notes (built) | External (Phase 4) |
|---|---|---|
| Mutation | Server Action + `<form>` | Route Handler + `fetch` |
| Validation | Zod in the action | Zod in the handler |
| Invalidation | `updateTag` | `revalidateTag` |
| Errors | field errors / `{ ok: false }` | HTTP status → typed error → banner |
| Cache key | `notes:<userId>` | `remote-items` |

The external CRUD adds the parts HTTP forces on you: `Origin` checks, `content-type` and body-size
caps, status mapping (400/401/403/404/413/415/429/502), a timeout, and response validation. The
rules from this section still apply: authorize first, validate, write, invalidate, then redirect or
return a typed result.

The `/crud` hub links both flavours and carries the comparison table; its "try this" list mirrors
the one above.

**Doc.** `03-api-reference/02-components/form.md`, `03-api-reference/04-functions/updateTag.md`,
`03-api-reference/04-functions/cacheTag.md`, `03-api-reference/01-directives/use-cache.md`,
`01-getting-started/07-mutating-data.md`, `02-guides/forms.md`,
`03-api-reference/03-file-conventions/page.md`, `03-api-reference/04-functions/not-found.md`

---

## Appendix A — Doc index

All paths relative to `node_modules/next/dist/docs/01-app/`.

| Question | File |
|---|---|
| Project structure | `01-getting-started/02-project-structure.md` |
| Layouts & pages | `01-getting-started/03-layouts-and-pages.md` |
| Linking & navigating | `01-getting-started/04-linking-and-navigating.md` |
| Server & client components | `01-getting-started/05-server-and-client-components.md` |
| Fetching data | `01-getting-started/06-fetching-data.md` |
| Mutating data | `01-getting-started/07-mutating-data.md` |
| Caching | `01-getting-started/08-caching.md` |
| Revalidating | `01-getting-started/09-revalidating.md` |
| Error handling | `01-getting-started/10-error-handling.md` |
| CSS | `01-getting-started/11-css.md` |
| Images | `01-getting-started/12-images.md` |
| Fonts | `01-getting-started/13-fonts.md` |
| Metadata & OG | `01-getting-started/14-metadata-and-og-images.md` |
| Route handlers | `01-getting-started/15-route-handlers.md` |
| Proxy | `01-getting-started/16-proxy.md` |
| `use cache` | `03-api-reference/01-directives/use-cache.md` |
| `cookies()` | `03-api-reference/04-functions/cookies.md` |
| `proxy.ts` API (matcher, runtime, redirect) | `03-api-reference/03-file-conventions/proxy.md` |
| Server Actions (security, redirect, cache order) | `02-guides/server-actions.md` |
| `cacheLife` (semantics + presets) | `03-api-reference/04-functions/cacheLife.md` |
| `cacheTag` / `updateTag` / `revalidateTag` / `refresh` | `03-api-reference/04-functions/` |
| `io` / `connection` (request-time IO) | `03-api-reference/04-functions/io.md`, `connection.md` |
| Segment configs (`instant`, `ensureStatic`) | `03-api-reference/03-file-conventions/02-route-segment-config/` |
| `loading.tsx` (status codes) | `03-api-reference/03-file-conventions/loading.md` |
| `error.tsx` / `global-error` | `03-api-reference/03-file-conventions/error.md` |
| `generateStaticParams` | `03-api-reference/04-functions/generate-static-params.md` |
| Migration to Cache Components | `02-guides/migrating-to-cache-components.md` |
| Production checklist | `02-guides/production-checklist.md` |
| Forms | `02-guides/forms.md` |
| `<Form>` (`next/form`) | `03-api-reference/02-components/form.md` |
| `updateTag` / `cacheTag` / `use cache` | `03-api-reference/04-functions/updateTag.md`, `cacheTag.md`, `03-api-reference/01-directives/use-cache.md` |
| CRUD with Server Actions | `01-getting-started/07-mutating-data.md` |
| `page.tsx` `searchParams` | `03-api-reference/03-file-conventions/page.md` |
| Auth | `02-guides/authentication.md`, `authentication-with-cache-components.md` |
| Data security | `02-guides/data-security.md` |
| Testing | `02-guides/testing/vitest.md`, `playwright.md` |
| Prefetching | `02-guides/optimizing-prefetching.md` |
| Version 16 breaking changes | `02-guides/upgrading/version-16.md` |

---

## Appendix B — Change log

What this review changed in the app, and why. Kept short on purpose; `REVIEW.md` holds the
original point-in-time audit (Nov 2026, Next 16.4.3) and is superseded by this document.

| Change | Why |
|---|---|
| `TimeStamp` → `useSyncExternalStore` | `setState` in an effect is a lint error; a clock read in render aborts the build (§13.5) |
| 4 × `<img>` → `next/image` | LCP, layout stability, correct `srcset` (§11.2) |
| `images.remotePatterns` | `next/image` will not optimize an unlisted host |
| `app/page.tsx` wrapped in `<Suspense>` | an uncached read outside a boundary blocked the whole route |
| `app/error.tsx`, `app/global-error.tsx` added | there was no boundary above the project segment |
| Picker converted to thumbnail radiogroup | warms the optimizer at matching `sizes` (§13.6) |
| Panel wrapped in one `<form>` | `useFormStatus` cannot cross siblings; the card skeleton needed it (§7.3) |
| `FeaturedProductForm` → `FeaturedProductPicker` | it renders no form; a name that lies costs more than a rename |
| Grid `items-start` | the default `items-stretch` stretched the short card, leaving dead space |
| Six `/rendering` pages added | SSG, ISR, `io()`, `generateStaticParams` + upgrade, and the three cache scopes — each runnable, each with tips and traps (§6.9–6.11, §13.5–13.6) |
| Session actions use `refresh()`, not `revalidatePath` | invalidating the route discarded two shared cache entries to reflect a cookie change (§6.5) |
| Artificial delay moved inside the `use cache` scope | the cost belongs to producing data, not to rendering; it was being re-paid whenever the route re-rendered |
| Catalog demo bounds its id space | a junk id would otherwise create a cache entry before being rejected (§6.10) |
| Auth core added (`/login`, `/register`, `/dashboard` gate) | Phase 1: a real session, not a toy user (§17) |
| Session tokens hashed in SQLite; HMAC in the cookie | a DB leak must not hand over usable cookies; the proxy must reject tampering without a DB query (§17.1, §17.8) |
| scrypt `N=131072` with parameters stored in the hash | OWASP's current 128 MB target; the stored prefix allows a future increase (§17.7) |
| Registration transaction wraps user + first session | no half-created accounts; no `await` inside `BEGIN`/`COMMIT` (§17.3) |
| Navbar reads the optional session inside Suspense | the public shell still prerenders; the user menu is a dynamic hole (§17.5) |
| Demo links moved into `DemoMenu` | the navbar already had ten links; grouping keeps the primary row readable |
| `COOKIE_SECURE=false` in `.env.local` | local `npm start` is HTTP; production keeps `Secure` (§17.8) |
| Settings area added (`/dashboard/settings`) | Phase 2: name, email, password, sessions, and account deletion (§17.11) |
| Re-auth required for email, password, and delete | a stolen session must not move the login key or lock the owner out (§17.11) |
| Password change and session revocation in one transaction | there must be no moment where the new password works and the old sessions still do (§17.11) |
| Dashboard sidebar, overview, `loading.tsx`, `error.tsx` | the private area now has a shell, skeletons, and a recovery path instead of toy text |
| Dashboard/auth pages `robots: noindex` | private pages should not be indexed even before the proxy redirect |
| Settings forms are uncontrolled and keyed by `resetKey` | success clears password fields without `useEffect`; failure keeps what was typed (§17.11) |
| `refresh()` after settings writes | reruns the current route's dynamic work (navbar name, session list) without purging unrelated cached pages (§17.11) |
| Temporary `/api/health/db` removed | Phase 0 proved the driver; the app's own pages and queries carry the proof now |
| `getCurrentSession()` starts with `io()` | a session check compares `expires_at` with the clock; with Partial Prefetching, `cookies()` can resolve during a runtime prefetch, and the sync `Date.now()` + SQLite read would be captured into prefetched output (§13.5, §17.1) |
| Optional-user catch rethrows Next internals | `getOptionalUser` must not turn an `io()`/dynamic suspension into “signed out”; `unstable_rethrow` lets React's control flow through |
| `turbopackIgnore` on the DB path | Turbopack traced the whole project because `DATABASE_PATH` is runtime config; the magic comment is the documented opt-out (§14) |
| Notes CRUD added (list, create, detail, edit, delete, status) | Phase 3: the canonical form → action → validate → write → `updateTag` → redirect flow (§18) |
| Notes read cached per user under one tag | one `cacheTag("notes:<userId>")`; `updateTag` after every write gives read-your-own-writes (§18.5) |
| Search, filter, and pagination live in the URL | `searchParams` + `next/form`; the view is shareable and the back button is correct (§18.4) |
| Optimistic delete and status toggle | `useOptimistic` + `useTransition`; handled failures return `{ ok: false }` so the row rolls back (§18.6) |
| Note list dates formatted on the server | formatting in the client with a different time zone would cause a hydration mismatch (§18.8) |
| 10 writes/minute per user | a cheap cap on scripted loops and double submits; production needs Redis (§18.8) |
| `/crud` hub + demo link | both CRUD flavours, the comparison table, and the try-this steps in one public page (§18.10) |
| Dashboard counts and Notes links | the overview now reflects the notes table and links to the CRUD (§18) |
| `npm run db:checkpoint` added | WAL mode keeps new notes in `app.db-wal`; a WAL-unaware viewer showed an empty table until the log was merged |

### Expected build surface

The auth routes were added, and the root navbar reads the optional session inside `<Suspense>`.
That means **every page has one dynamic hole**, so pages that used to be `○` now show `◐`; the
shell is still static. Phase 2 adds a second hole in the dashboard layout (the sidebar) and one in
each dashboard page.

```
◐ /                              ← navbar user hole + streamed ProductDetails
◐ /login                         ← static card + form/searchParams hole
◐ /register                      ← same
◐ /dashboard                     ← proxy gate + sidebar hole + requireUser/overview hole
◐ /dashboard/settings            ← same shell + sessions/password/delete sections
◐ /dashboard/notes               ← searchParams + requireUser + cached list hole
◐ /dashboard/notes/new           ← requireUser hole + static form
◐ /dashboard/notes/[id]          ← params + requireUser + cached detail hole
◐ /dashboard/notes/[id]/edit     ← same, with the form prefilled
◐ /crud                          ← static explainer; the navbar alone makes it ◐
```

`○` means no request-time read. `◐` means a static shell plus at least one `<Suspense>` hole. If a
page you expect to be `○` comes out `◐`, something in its tree now reads the request — in this
case, the shared navbar.

Verification: Phase 1 was checked with `tsc`, `lint`, `next typegen`, and a production build +
manual flow in your terminal. Phase 2 added the settings area; Phase 3 added the notes CRUD, the
`/crud` hub, and the optimistic list. Both were checked with `tsc`, `lint`, and `next typegen`;
run `npm run build` and walk the notes list from §18.9.
