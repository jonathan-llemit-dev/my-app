# Plan — Authentication + two CRUD features

Status: **reviewed, approved, no code written yet.**
Target: `next@16.5.0-canary.53`, React 19.3, `cacheComponents: true`, `partialPrefetching: true`.
Every Next-specific claim below comes from `node_modules/next/dist/docs/` (paths cited per phase).

Confirmed on 2026-11-29: local learning only · hand-rolled auth · SQLite via `node:sqlite` ·
`api.restful-api.dev` · notes as the internal entity · upgrade `/dashboard` · no extras in v1.

---

## How to read this plan

- §1 is the decisions. §2 is the route map. §3–4 are the storage and security rules.
- §5 is the work, in phases. Each step says **what**, **why**, and **how to observe it**.
- §6 is the manual test matrix. §10 is the best-practice checklist. §11 is what changed in this
  review.
- Build symbols used later: `○` = static, `◐` = static shell plus dynamic holes, `ƒ` = dynamic.
- **Bold terms** on first use are defined in the glossary below.

### Plain-language glossary

| Term | What it means here |
|---|---|
| **Server Component** | A component that runs only on the server. The default in the App Router. |
| **Client Component** | A file marked `"use client"`. It ships JavaScript and can use hooks and events. |
| **Server Action** | A server function a form or client component can call as a POST endpoint. Marked `"use server"`. |
| **Route Handler** | A `route.ts` file that answers HTTP verbs (`GET`, `POST`, …). Not part of the UI tree. |
| **DAL** | Data Access Layer: one server-only module that owns session checks and database reads. |
| **DTO** | Data Transfer Object: the small, safe shape you return to the UI (no password hash, no raw row). |
| **Session** | A server-side row that says “this browser is signed in as user X”. The cookie carries a token that points at it. |
| **HMAC** | A keyed hash. It proves a value was signed by someone who knows the secret, without encrypting it. |
| **Salt** | Random bytes added to a password before hashing, so two users with the same password get different hashes. |
| **scrypt** | A deliberately slow, memory-heavy password hash. Slow is the point: guesses become expensive. |
| **Cache tag** | A label on cached data (`notes:abc`). You can invalidate every entry carrying that label. |
| **`use cache`** | A directive that stores a function's return value in Next's server cache. The function may not read cookies. |
| **PPR / App Shell** | Partial Prerendering: a cached shell is sent instantly, and uncached parts stream in through `<Suspense>`. |
| **Dynamic hole** | The part of a PPR page that waits for the request (a session read, `searchParams`, a fresh query). |
| **SWR** | Stale-while-revalidate: serve the old value once, refresh in the background, show the new value next time. |
| **Optimistic UI** | Show the expected result immediately, then reconcile or roll back when the server answers. |
| **CSRF** | Cross-Site Request Forgery: another site makes your browser send a state-changing request. |
| **IDOR** | Insecure Direct Object Reference: changing an id in the URL to reach someone else's row. |
| **Open redirect** | A `?next=` value that sends the user to another site after login. We validate it. |
| **Rate limit** | A cap on attempts per identity and time window, to slow brute force and abuse. |
| **WAL** | SQLite's write-ahead log mode. Better concurrency; it creates `-wal` and `-shm` files. |
| **Transaction** | A group of SQL statements that either all commit or all roll back. |
| **Migration** | A numbered schema change, tracked so it runs once (`PRAGMA user_version`). |

---

## 0. The plan in one paragraph

Build a small but real **notes app** inside this learning repo. It gets hand-rolled credentials
auth (register, login, logout, sessions, profile/password settings, account deletion), a
**server-first CRUD** for per-user notes (forms, Server Actions, validation, search/filter/
pagination, optimistic updates), and a **second CRUD against a third-party REST API**
(`api.restful-api.dev`) driven by Route Handlers and client-side `fetch` with real HTTP semantics.
Auth pages, the dashboard, and the CRUD demos are isolated, linked from a `/crud` hub and the
navbar, and written to be read: each step names its concept, how to observe it, and the trap it
demonstrates.

Two deliberate contrasts:

| | Notes CRUD | External CRUD |
|---|---|---|
| Mutation path | Server Action + `<form>` | Route Handler + `fetch` from a client component |
| Validation | Zod on the server, errors via `useActionState` | Zod in the handler, errors as JSON + status |
| Cache | `use cache` keyed by user id, `cacheTag`, `updateTag` | short-lived `use cache`, `revalidateTag` from the handler |
| Auth | every action re-checks ownership | every write handler re-checks the session |
| Failure UX | inline field errors | HTTP status → typed error → banner |

### Request flow

```
Browser
  │
  ├─ proxy.ts            signature check only, no DB ──► /login?next=…
  │
  ├─ root layout         <Suspense> Navbar(user) ── DAL ── SQLite
  │
  ├─ dashboard layout    <Suspense> Sidebar(user) ── DAL
  │
  └─ page                <Suspense> ── requireUser() ── DAL
                                      └─ cached read: use cache + tag notes:<userId>

Mutation   form → action → requireUser → zod → SQL → updateTag → redirect
API        fetch → handler → assertSameOrigin → session → zod → remote → revalidateTag
```

---

## 1. Decisions

### Core choices (confirmed)

| Decision | Choice | Why | Rejected alternative |
|---|---|---|---|
| Runtime target | **Local learning only** (`npm run dev` / `npm start`) | No serverless filesystem or multi-instance constraints; SQLite on disk is honest. | Vercel/serverless would force Turso/Postgres and change the session story. |
| Auth | **Hand-rolled sessions** (scrypt + signed cookie + `sessions` table + DAL) | The repo is a learning guide; the docs' auth guide spells out every piece, and rolling it exposes what a library hides. | Better Auth / Auth.js — production choice, but it hides the lesson. |
| Storage | **SQLite via `node:sqlite`** (built into Node 24, zero native deps) | Real SQL with constraints, indexes, and transactions, without a `better-sqlite3` Windows build. | JSON file store (simpler, no SQL), Prisma/Postgres (heavier). |
| Internal CRUD | **Notes** (title, body, draft/published) | Ownership and authorization are obvious; the form surface stays small enough to read. | Tasks/projects would add fields without adding concepts. |
| External CRUD | **`https://api.restful-api.dev/objects`** | Writes actually persist: POST → GET shows it, PUT changes it, DELETE → 404. Verified from this machine. | DummyJSON (richer data, but *all writes are simulated* — the list never changes). |
| User area | **Upgrade `/dashboard`** in place | Natural URLs; reuses the nested layout and settings route that already exist. | New `/account` area, leaving the toy demo intact. |
| Extras | **None in v1** | Keep the first delivery tight: auth, dashboard/settings, notes CRUD, external CRUD, docs. | Password reset, Vitest, roles/admin — later. |

### Supporting choices

| Decision | Choice | Why |
|---|---|---|
| Validation | **Zod** | One schema serves forms and handlers; the docs use it. |
| Password hash | **scrypt, `N=131072`, `r=8`, `p=1`, 16-byte salt, 64-byte key, 256 MB `maxmem`** | This is OWASP's current 128 MB target. If a small machine makes login feel slow, `N=65536` (64 MB) is the documented fallback; the parameters are stored in the hash either way. |
| Session transport | **Opaque 32-byte token in an httpOnly cookie; `sha256(token)` in the DB** | Revocable server-side sessions; a DB leak does not hand over usable cookies. |
| SQLite types | **Upgrade `@types/node` to `^24`** | Installed 20.19.43 has no `node:sqlite` types; `tsc` would fail. |
| Server marker | **`server-only`** package (tiny) | A build error if a DAL module is ever imported into a Client Component. |
| Session cookie name | `session` in dev, `__Host-session` is a documented production hardening step | `__Host-` requires `Secure`, `Path=/`, no `Domain`, and a genuinely secure origin; local HTTP checks are easier without it. |

**Checked:** Node `v24.16.0`, npm `12.1.0`, `node:sqlite` loads. `@types/node` is `20.19.43` and
has no `sqlite.d.ts` — the upgrade is a hard prerequisite, not a preference.

**Scope honesty:** this is a teaching implementation. The docs recommend an auth library for
production; the checklist in §10 is the bar this code must meet, not a claim that hand-rolled auth
is the right production choice.

---

## 2. Routes and files

```
PUBLIC
  /                          existing home
  /login                     sign in            (generic error, next= support, noindex)
  /register                  create account     (name, email, password, confirm, noindex)
  /crud                      hub: both CRUD flavours, comparison, try-this steps, gotchas
  /crud/external             remote inventory   (read public; writes require a session)

AUTHENTICATED  (proxy gate + DAL check + per-action check)
  /dashboard                 overview: counts, recent notes, session info
  /dashboard/notes           list: search ?q=, filter ?status=, pagination ?page=
  /dashboard/notes/new       create
  /dashboard/notes/[id]      detail
  /dashboard/notes/[id]/edit update
  /dashboard/settings        profile, password, sessions, danger zone

JSON API  (Route Handlers; own auth checks, never called from our own components)
  /api/remote-objects        GET list, POST create
  /api/remote-objects/[id]   GET one, PUT replace, PATCH merge, DELETE

TEMPORARY SPIKE (delete once Phase 0 proves SQLite)
  /api/health/db             GET: version, row count, transaction rollback proof
```

Route groups: `app/(auth)/` holds `login` and `register` (no URL segment, centred card layout);
`app/(main pages)/crud/` keeps the public hub under the existing group; `app/dashboard/` is
upgraded in place.

### Module map

```
lib/
  db.ts                      lazy DatabaseSync singleton, PRAGMAs, user_version migrations
  validation.ts              shared Zod schemas + FormData helpers
  auth/
    password.ts              scrypt hash/verify, dummy verify for unknown emails
    token.ts                 sign/verify opaque token (pure crypto, no DB — proxy imports this)
    session.ts               session rows + cookie (server-only)
    dal.ts                   getCurrentUser, getOptionalUser, getCurrentSession, requireUser, getSessionUser
    rate-limit.ts            in-memory fixed window
  notes/
    data.ts                  cached reads + DTOs
    actions.ts               "use server" actions: create/update/delete/status
  remote/
    client.ts                fetch wrapper: timeout, status → typed error
    service.ts               list/create/update/delete + response validation + DTO mapping
    data.ts                  cached list for the page (use cache + tag)
proxy.ts                     optimistic gate for /dashboard only
types/server-only.d.ts       only if the package is not added

app/(auth)/layout.tsx        centred card shell
app/(auth)/login/page.tsx    + LoginForm.tsx
app/(auth)/register/page.tsx + RegisterForm.tsx
app/dashboard/layout.tsx     sidebar shell (user read inside <Suspense>)
app/dashboard/page.tsx       overview
app/dashboard/notes/...      list, new, [id], [id]/edit, loading, error
app/dashboard/settings/...   page + ProfileForm / PasswordForm / SessionsPanel / DangerZone
app/(main pages)/crud/page.tsx
app/(main pages)/crud/external/page.tsx + RemoteInventoryPanel.tsx
app/api/remote-objects/route.ts
app/api/remote-objects/[id]/route.ts
components/
  auth/SubmitButton.tsx      useFormStatus button
  auth/FormMessage.tsx       inline error/success, aria-live
  nav/UserMenu.tsx           signed-in menu (dashboard, settings, sign out form)
  nav/DemoMenu.tsx           groups the demo links (the navbar already has 10)
```

Every module under `lib/` imports `server-only` **except** `token.ts` (the proxy imports it, and
proxy is a server layer but not a React Server Component layer) and `validation.ts` (shared
schemas). That exception is deliberate; do not add `server-only` to `token.ts` without re-testing
the proxy bundle.

**In-app explainers (the repo's per-demo rule).** The `/crud` hub is the written explainer for both
CRUDs: what each shows, the comparison table, "try this" steps, and the gotchas. The two working
pages (`/dashboard/notes`, `/crud/external`) carry a compact collapsible `<details>` block at the
bottom with *What this shows / Observe / Gotchas*. Auth and settings pages stay clean; their
explanation lives in `STUDY-GUIDE.md` §17 and a "How this works" link on the hub.

---

## 3. Storage model

```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,                    -- crypto.randomUUID()
  email         TEXT NOT NULL COLLATE NOCASE UNIQUE, -- stored lower-case and trimmed
  name          TEXT NOT NULL CHECK (length(name) BETWEEN 2 AND 80),
  password_hash TEXT NOT NULL,                       -- scrypt$N$r$p$salt$hash (base64url)
  created_at    INTEGER NOT NULL,                    -- epoch ms
  updated_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id           TEXT PRIMARY KEY,                     -- sha256(token) hex, NOT the token
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at   INTEGER NOT NULL,
  expires_at   INTEGER NOT NULL,
  user_agent   TEXT,
  last_seen_at INTEGER
);
CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions(user_id);
CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS notes (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  body       TEXT NOT NULL DEFAULT '' CHECK (length(body) <= 5000),
  status     TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS notes_user_updated_idx ON notes(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS notes_user_status_idx ON notes(user_id, status, updated_at DESC);
```

Storage rules:

- **Every query that touches user data includes `user_id` in the `WHERE` clause.** Ownership is a
  SQL condition, not a separate `if` that can be forgotten.
- **No `await` inside a transaction.** `DatabaseSync` is synchronous, but `await` yields, and
  another request can reuse the same connection — its writes would join your transaction. Hash and
  validate first, then run `BEGIN … COMMIT` with only synchronous statements.
- **Migrations use `PRAGMA user_version`.** Version 0 → 1 creates the schema; future versions run
  in order and are skipped once recorded. `CREATE TABLE IF NOT EXISTS` alone is not a migration.
- **The DB file is `.data/app.db`**, overridable with `DATABASE_PATH`. `.data/` is gitignored.
- **OneDrive caveat:** this repo lives under `OneDrive\Desktop`. OneDrive can sync `-wal`/`-shm`
  files while SQLite writes, producing `SQLITE_BUSY` or lock errors. If that happens, point
  `DATABASE_PATH` at `%LOCALAPPDATA%\nexttest\app.db` (outside OneDrive). Default stays `.data` so
  the file is easy to find.
- `getDb()` is lazy (no DB open at import, so `next build` does not create the file) and memoised
  on `globalThis` so Turbopack HMR does not leak connections. It sets the PRAGMAs on every new
  connection, because `foreign_keys` is per-connection.
- SQLite is synchronous and blocks the event loop while a statement runs. Fine at this scale;
  `connection()` is the escape hatch if a query ever runs outside a request-time path
  (`03-api-reference/04-functions/connection.md`, "Synchronous database drivers").
- `DATABASE_PATH=:memory:` is the test path. WAL is not available in memory mode; that is fine.
- Node may print an `ExperimentalWarning` for `node:sqlite`. It is harmless; if a future Node
  removes the API, the JSON fallback is the escape hatch.

---

## 4. Security model

### Identity and sessions

1. **Authentication vs session management vs authorization.** Login proves identity; a session
   remembers it across requests; authorization decides whether *this* user may touch *this* row.
2. **Layouts are not a security boundary.** A layout that returns `null` does not stop the page or
   an action from running. The proxy is optimistic; the DAL is authoritative; every action and
   handler re-checks.
3. **Cookie flags:** `httpOnly`, `secure` in production (override with `COOKIE_SECURE=false` only
   for local HTTP checks), `sameSite=lax`, `path=/`, 30-day `maxAge`. The value is
   `token.signature`; the DB stores `sha256(token)`. The signature lets the proxy reject forged
   cookies without a DB hit; the DB is the truth for revocation and expiry.
4. **Session fixation:** on successful login, delete any session referenced by the incoming cookie
   before issuing a new one. On password change, delete every session except the current one.
5. **Token rules:** 32 random bytes (256 bits), base64url; signature compared with
   `timingSafeEqual`; parse `token.signature` by the **last** dot; never log the token.
6. **Expired sessions** are rejected by the DAL and cleaned up on login/logout, not during render.
   Expiry is absolute (30 days); `touchSession()` updates `last_seen_at` on mutations, not a sliding
   cookie.
7. **`__Host-` prefix** is the production hardening step (`Secure`, `Path=/`, no `Domain`). Local
   HTTP checks use the plain `session` name; the constant lives in one place.

### Passwords

8. **scrypt parameters:** `N=131072, r=8, p=1`, 16-byte random salt, 64-byte key,
   `maxmem=256 MB`. Store `scrypt$N$r$p$salt$hash`, so parameters can be upgraded and old hashes
   still verify. If login latency is painful on a small machine, drop to `N=65536` and record it
   in the hash prefix.
9. **Never trim a password.** Spaces are valid. Trim and lower-case the email only.
10. **Length cap:** 8–128 characters, at least one letter and one number. The cap prevents
    pathological input; the minimum is honest, not theatrical.
11. **Unknown email still runs a dummy verify** with a constant hash, so response time does not
    disclose account existence. Login errors are always "Invalid email or password".
12. **Registration may say the email is taken** — a deliberate UX/security trade-off, documented
    in the guide. Login never does.

### Authorization and input

13. **Re-authorize in every action and handler**, close to the data. A hidden button is not a
    permission check. Delete a resource with `WHERE id=? AND user_id=?`, then check `changes`.
14. **404, not 403, for another user's row.** Confirming that a row exists is itself a leak.
15. **Validate every input** with Zod: `FormData` is strings, JSON is `unknown`. Never accept
    `user_id`, `created_at`, or ownership from the client.
16. **Prepared statements only**; escape `%` and `_` in `LIKE` searches and use `ESCAPE '\'`.
17. **Cap request bodies.** Server Actions default to 1 MB; Route Handler mutations check
    `content-type: application/json` and a 16 KB `content-length` cap before parsing.
18. **XSS:** render user text through React (it escapes) and `whitespace-pre-wrap`; no
    `dangerouslySetInnerHTML`. There is no markdown renderer in v1.

### Transport, CSRF, redirects

19. **CSRF:** Server Actions already compare `Origin`/`Host`. Route Handler mutations call
    `assertSameOrigin`, which requires an `Origin` matching `Host`/`X-Forwarded-Host`; if `Origin`
    is absent, accept only `Sec-Fetch-Site: same-origin`, otherwise 403. `SameSite=Lax` is the
    second layer. Logout is POST-only — a GET logout can be triggered by a prefetch or an image
    tag.
20. **Open redirect:** `next` must start with `/`, must not start with `//`, must not contain a
    backslash, and must resolve to the same origin under `new URL(next, base)`. Reject anything
    else.
21. **Email changes require the current password.** A stolen session must not be enough to move
    the account to another address. (Verification email is out of scope.)
22. **Destructive actions re-authenticate:** password change, account deletion, email change.
    Account deletion also requires typing `DELETE`.

### Data exposure and operations

23. **Return DTOs, not rows:** `{ id, name, email }`, `{ id, title, body, status, … }`. Never
    `password_hash`, never `user_id` in client props, never a raw session row.
24. **No secrets in cache keys or tags.** Cache keys and tag values are stored as plain text
    (`authentication-with-cache-components.md` §Step 4). Key on a stable id, not an email/token.
25. **Log server-side, show generic errors.** A 500 page says "Something went wrong"; the log has
    the digest/detail. Never log passwords or cookies.
26. **Rate limits:** login 5 attempts / 10 min per IP, plus 20 / hour per email (the email
    bucket is higher so one attacker cannot easily lock a victim out); writes 10 / min per user.
    In-memory, per-instance, reset on restart — document that production needs Redis or host
    limits.
27. **Remote API:** 8-second timeout, explicit status mapping, validate the response shape, never
    forward raw remote errors, and never send credentials to it.

---

## 5. Phase plan

### Phase 0 — Groundwork and the one risky spike

Goal: prove the storage layer inside Next *before* building features on it.

| Step | Do | Concept / why | Observe |
|---|---|---|---|
| 0.1 | `npm i zod server-only`; `npm i -D @types/node@^24` | One schema lib; `node:sqlite` types; server-only marker | `npx tsc --noEmit` resolves `node:sqlite` |
| 0.2 | Generate `SESSION_SECRET`; create `.env.local` (gitignored) + `.env.example` (commit: `SESSION_SECRET`, `DATABASE_PATH`, `COOKIE_SECURE`, `REMOTE_API_URL`); allow `.env.example` in `.gitignore`; add `.data/` | Secrets never in code; fail fast when missing | App starts; a missing secret says exactly what to run |
| 0.3 | `lib/db.ts`: lazy `DatabaseSync`, `mkdir .data`, PRAGMAs, `user_version` migration, `globalThis` singleton | SQLite lifecycle, idempotent migration, HMR | Second request reuses one connection |
| 0.4 | **Spike:** `/api/health/db` runs `SELECT sqlite_version()`, a parameterized insert, a transaction that rolls back, and returns a row count | Does `node:sqlite` survive Turbopack, and do transactions/parameters work? | JSON proves version, insert, rollback, count |
| 0.5 | `npx tsc --noEmit`, `npm run lint`, then **you run `npm run build`** and `curl /api/health/db` | The only check that sees bundling + prerender | Build succeeds; `curl` returns the proof JSON |

**Fallback if the spike fails:** swap `lib/db.ts` for an `fs/promises` JSON store behind the same
functions (`getUserByEmail`, `insertNote`, …). The rest of the plan is unchanged; only SQL and
transactions go away. Decide immediately — do not build Phase 1 on an unproven DB.

**Acceptance:** build succeeds, health route returns version/insert/rollback/count, `.data/app.db`
exists, `tsc` and lint clean.

**Docs:** `03-api-reference/04-functions/connection.md` (sync drivers), `02-guides/data-security.md`
(server-only), `01-getting-started/02-project-structure.md` (env placement).

---

### Phase 1 — Auth core

Goal: a real session that survives reloads and is checked in the right places.

| Step | Do | Concept / why | Observe |
|---|---|---|---|
| 1.1 | `lib/auth/password.ts`: `hashPassword`, `verifyPassword`, `DUMMY_HASH` with the parameters above | Salt, cost factor, constant-time compare | Same password → different hashes; verify is slow by design |
| 1.2 | `lib/auth/token.ts`: `createToken` (32 random bytes), `signToken`, `verifyToken` (HMAC-SHA256, timing-safe) | Signing ≠ encrypting; signature is a cheap tamper check | Tamper one character in DevTools → proxy treats you as signed out |
| 1.3 | `lib/auth/session.ts`: insert `sha256(token)`, set/clear cookie, `getSessionByToken`, `touchSession`, cleanup expired rows | httpOnly/secure/sameSite; server-side revocation | `document.cookie` does **not** show the session; DevTools → Application → Cookies does |
| 1.4 | `lib/auth/dal.ts`: `getCurrentUser` (`react.cache`), `getOptionalUser` (catch → null), `getCurrentSession` (user + session id, for settings), `requireUser` (redirect), `getSessionUser` (nullable, for handlers) | DAL centralises auth + DTO; `cache` dedupes per render only | Remove the DAL call from a page → it renders without a user |
| 1.5 | `proxy.ts`: verify signature only; gate `/dashboard/*`; append `?next=`; never redirect *away* from auth pages | Proxy is optimistic and runs on prefetches; no DB here | Logged out `/dashboard` → 307 to `/login?next=%2Fdashboard`; a revoked but signed cookie does not loop |
| 1.6 | `/register`: static shell + `<Suspense>` around the form (it reads `?next`); action: Zod → hash → `BEGIN` → insert user → insert session → `COMMIT` → cookie → redirect | Validation, transaction, auto-login; no `await` inside the transaction | Weak password → inline errors; duplicate email → generic message; success → `/dashboard` |
| 1.7 | `/login`: same shell/Suspense shape; generic error; rate limit; validate `next`; rotate session | Enumeration, brute force, open redirect, fixation | 6 wrong attempts → "Too many attempts"; `?next=//attacker.invalid` → ignored |
| 1.8 | `logout` action: delete row + cookie + `redirect('/login')`; **POST only** | GET logout is a prefetch/CSRF foot-gun | A GET link cannot sign you out; the form can |
| 1.9 | Navbar: server wrapper reads nullable user; `UserMenu` (dashboard/settings/sign out) vs Sign in/Register; add `DemoMenu` | Dynamic shell without blocking the page; a DB hiccup must not blank every page | Sign in → name appears; sign out → links change, no full reload |

**Design notes**

- `useActionState` signature is `(prevState, formData)`. Return `{ errors, values }` and either
  control the fields or key the form on a submit counter; React resets uncontrolled fields after an
  action, so `defaultValue` alone does not reliably restore a failed submission.
- **Auth pages read `searchParams`.** Read it in a server child inside `<Suspense>`, not at the
  page top, or the build reports a blocking runtime read. The static shell is the heading and card.
- `getOptionalUser` is for the navbar: it catches DB errors, logs them, and returns `null` so a
  public page still renders. `requireUser` must **not** swallow errors — a protected page should
  fail loudly, not silently look signed out.
- Token format `token.signature`; signature covers the token string only. The cookie name lives in
  one constant so the `__Host-` change is one line. In `proxy.ts`, read `request.cookies.get(...)`,
  not `next/headers` `cookies()`; the proxy has the request object and does not need the render
  API.
- `requireUser()` redirects to `/login`; the richer `?next=` comes from the proxy. The DAL does not
  try to reconstruct the pathname.
- Proxy matcher excludes `/api`, `_next`, and static assets. Handlers do their own auth.
- If the login page sees an already-valid session, it may show "You're already signed in" with a
  dashboard link instead of redirecting. Do not redirect from the proxy — that is where a
  signature-valid/DB-revoked cookie creates a loop.

**Acceptance:** register → cookie set → dashboard renders; logout → protected URL redirects;
wrong password generic; rate limit fires; `next` cannot leave the origin; `tsc`/lint clean.

**Checkpoint:** you run `npm run build`; auth routes build as `◐` (static shell + dynamic holes),
not `○`.

**Docs:** `02-guides/authentication.md`, `02-guides/authentication-with-cache-components.md`,
`03-api-reference/04-functions/cookies.md`, `01-getting-started/16-proxy.md`,
`03-api-reference/03-file-conventions/proxy.md`, `02-guides/data-security.md`,
`02-guides/server-actions.md`.

---

### Phase 2 — Dashboard and settings

Goal: the authenticated area feels like an app, not a demo.

| Step | Do | Concept / why | Observe |
|---|---|---|---|
| 2.1 | `app/dashboard/layout.tsx`: sidebar + `children`; user read in `<Sidebar/>` inside `<Suspense>`; `robots: noindex` | Top-level `await cookies()` in a layout blocks the whole segment | Shell paints, user chip streams in |
| 2.2 | `/dashboard`: counts by status, 5 recent notes, member-since, link cards | Parallel queries with `Promise.all`; per-request data under Suspense | Counts match notes; changing a note updates on next visit |
| 2.3 | Profile section: a **Name** form (no re-auth) and a **separate Email** form (current password + new email) | Email is an identity key; a stolen session must not move it | Wrong current password blocks the email change; name saves alone |
| 2.4 | Password form: current + new + confirm | Re-auth; re-hash; revoke **other** sessions | Change password in browser A → browser B is signed out on next request |
| 2.5 | Sessions panel: `created_at`, `last_seen_at`, user agent (truncated/escaped); "sign out other devices" | Server-side session management is the payoff of opaque tokens | Two browsers → both listed; revoke → one dies |
| 2.6 | Danger zone: delete account (password + type `DELETE`) | Cascade delete; clear cookie; redirect home | Account, notes, and sessions gone; old cookie useless |
| 2.7 | `loading.tsx`, `error.tsx`, metadata (`robots: noindex` on auth + dashboard) | Boundaries per segment; error UI is client | Throttle network → skeleton; a forced error → boundary |

**Design notes**

- **Every dashboard page calls `requireUser()` inside its own Suspense child.** The layout's
  `Sidebar` check is not a boundary; it can render alongside a page that skipped its check.
- `updateProfile` handles the SQLite `UNIQUE` constraint as a field error, not a 500.
- Email and password changes share a 5/minute re-authentication limit, so a stolen session cannot
  brute-force the current password.
- `changePassword`: verify current → hash new (both async) → **then** `BEGIN`, update hash, delete
  other sessions, `COMMIT`. Never hold the transaction across the hash.
- Deleting a user relies on `ON DELETE CASCADE`; `PRAGMA foreign_keys = ON` is per connection —
  set it in `getDb()` or the cascade silently does nothing.
- **Do not call `updateTag` after deleting the account.** It schedules a re-render of the current
  route, which would call `requireUser()` for a user that no longer exists. Delete, clear the
  cookie, redirect. Cached notes for that id are harmless and evict on their own.
- `last_seen_at` is updated on login and on session-authenticated mutations, never during a render.
- Forms use `autoComplete="name" | "email" | "current-password" | "new-password"`; messages use
  `role="status"` / `aria-live="polite"`.

**Acceptance:** name/email/password changes persist across restart; other sessions die on
password change; deleting the account removes notes and sessions; no auth data in client props.

**Docs:** `03-api-reference/03-file-conventions/layout.md` (Suspense caveat),
`03-api-reference/03-file-conventions/loading.md`, `03-api-reference/03-file-conventions/error.md`,
`02-guides/forms.md`, `03-api-reference/04-functions/redirect.md`.

---

### Phase 3 — Internal CRUD (notes)

Goal: the canonical "forms + Server Actions + cache tags" CRUD, end to end.

| Step | Do | Concept / why | Observe |
|---|---|---|---|
| 3.1 | `lib/notes/data.ts`: `getNotesForCurrentUser` requires the user, then calls an unexported `getNotesByUserId` with `'use cache'`, `cacheTag('notes:'+userId)`, `cacheLife('minutes')` | Never read `cookies()` inside `use cache`; pass the id in | Second visit is fast; an out-of-band DB edit is invisible until the tag expires |
| 3.2 | List page: `searchParams` Promise passed into `<Suspense>`; `next/form` search; status filter; page links; count + empty state | URL as state: shareable, back-button-correct; `next/form` does client nav + prefetch | Copy `?q=foo&status=draft&page=2` into a new tab → same view |
| 3.3 | Create page/action: Zod, `requireUser`, insert with `user_id` from the session, `updateTag` **before** `redirect` | Mass assignment: never accept `user_id` from the form | Create → redirect to detail; the list shows it immediately |
| 3.4 | Detail page: `getNoteForCurrentUser(id)` → `notFound()` when null | Ownership in the query; 404 vs 403 | Another user's note id → 404 UI (see the status note below) |
| 3.5 | Edit page/action: same schema, `UPDATE … WHERE id=? AND user_id=?`, check `changes` | Lost-update discussion: last write wins; `updated_at` is advisory | Edit → detail shows new text; editing a deleted note → "not found" |
| 3.6 | Delete: action + `useOptimistic` remove in a client list; action returns `{ok}` and never throws for a handled failure | Optimistic UI reverts when the transition ends without a successful re-render | Delete → row disappears instantly; kill the network → row comes back |
| 3.7 | Status toggle (draft ↔ published) with `useOptimistic` + `updateTag` | Small mutation, big UX difference; tag invalidation refreshes counts | Toggle → badge changes instantly; overview count updates |
| 3.8 | `/crud` hub: explains both CRUDs, links, comparison table | The repo's hub rule; the demo is discoverable | Hub links to `/dashboard/notes` (login gate) and `/crud/external` |

**Design notes**

- Validation: title 1–120, body ≤ 5000, status enum. Search `q` trimmed, max 100; `%`/`_` escaped
  for `LIKE … ESCAPE '\'`; `status` in `('all','draft','published')`; `page` clamped to
  `1..pageCount`. `pageSize = 10`; stable sort `updated_at DESC, id DESC`.
- `updateTag` only works in a Server Action (`updateTag.md`); Route Handlers use
  `revalidateTag(tag, profile)` or `revalidatePath`.
- `updateTag` re-renders the current route in the action response — that is why the list updates
  without a manual refresh.
- **Cache-key growth:** every distinct `q/status/page` creates a cache entry. `cacheLife('minutes')`
  evicts within an hour and `q` is capped, so this is acceptable here; a production app would
  cache only by user and filter in memory. This trade-off goes in the guide.
- **The detail page's HTTP status.** The page streams, so `notFound()` usually runs after the
  response has started and the status is **200 with `noindex`**, even though the 404 UI renders.
  The matrix says "404 UI", not "404 status". A true 404 would require the route to block on the
  request and give up its static shell; with Cache Components that escape hatch must be verified
  before promising it, so we accept 200 + `noindex` by default and document the trade-off.
- `params` is a Promise too. Read `params` and `searchParams` inside the Suspense child, not at the
  page top.
- Render the body as text with `whitespace-pre-wrap`; no HTML/markdown injection.
- An optimistic action must return `{ ok: false, message }` for handled failures; throwing sends
  the user to `error.tsx` and loses the chance to roll back gracefully.

**Acceptance:** create/read/update/delete all work; search/filter/pagination survive refresh;
another user's note is invisible in the list and 404-UI on direct URL; optimistic delete rolls
back on failure; `tsc`/lint clean.

**Checkpoint:** build + manual matrix. Notes routes are `◐`.

**Docs:** `01-getting-started/07-mutating-data.md`, `02-guides/forms.md`,
`03-api-reference/02-components/form.md`, `03-api-reference/04-functions/updateTag.md`,
`03-api-reference/04-functions/cacheTag.md`, `01-getting-started/08-caching.md`,
`03-api-reference/03-file-conventions/page.md` (`searchParams`),
`03-api-reference/04-functions/not-found.md`.

---

### Phase 4 — External CRUD (`api.restful-api.dev`)

Goal: the same CRUD against a remote source of truth, with real HTTP semantics.

Probed behaviour (verified from this machine):

```
POST   /objects        → 200 { id, name, data }
GET    /objects/:id    → 200 / 404
PUT    /objects/:id    → 200 (replace)
PATCH  /objects/:id    → 200 (top-level merge; nested `data` is REPLACED)
DELETE /objects/:id    → 200 { message } ; next GET → 404
```

The PATCH detail matters: `PATCH { data: { inStock: false } }` replaces the whole `data` object and
silently drops `category`/`price`. The toggle sends the full `data` object (read-modify-write) or
uses `PUT`.

| Step | Do | Concept / why | Observe |
|---|---|---|---|
| 4.1 | `lib/remote/client.ts`: base URL from env, `AbortSignal.timeout(8000)`, status → typed error (`RemoteNotFound`, `RemoteRateLimited`, `RemoteUnavailable`, `RemoteTimeout`) | A remote is not your DB: it can be slow, rate-limited, or gone | Stop the network → banner + retry, no crash |
| 4.2 | `lib/remote/service.ts`: Zod-validate the **response** shape, flatten `data` into `{ category, price, inStock }`, map DTOs | Don't trust remote JSON; it is `unknown` until parsed | A malformed object becomes a typed error, not a crash |
| 4.3 | Route Handlers: `GET`/`POST` on `/api/remote-objects`, `GET`/`PUT`/`PATCH`/`DELETE` on `/[id]`; `RouteContext<'/api/remote-objects/[id]'>`; `await ctx.params` | Web Request/Response; status codes; `405` for free | `curl -i` every verb; `PUT` replaces, `PATCH` merges top-level |
| 4.4 | Handler guards: `getSessionUser()` → 401; `assertSameOrigin` → 403; `content-type`/size → 415/413; rate limit → 429 + `Retry-After`; Zod → 400 with field errors; missing row → 404; create returns 201 + `Location` | Handlers are public endpoints, same as actions | `curl` without cookie → 401; wrong `Origin` → 403; 11th write → 429 |
| 4.5 | Page + `RemoteInventoryPanel`: server list (cached, tagged) → client panel; `useOptimistic` add/delete; `fetch` mutations; local request log (method, status, ms) | Optimistic UI against a remote; the log makes HTTP visible | Create → appears instantly; edit → persists after reload; delete twice → 404 handled |
| 4.6 | Cache: `'use cache'` + `cacheTag('remote-items')` + `cacheLife('minutes')` in `lib/remote/data.ts`; after writes `revalidateTag('remote-items', { expire: 0 })` in the handler; `router.refresh()` in the panel | The remote is truth, the cache is a copy; `updateTag` vs `revalidateTag` contexts | After a write, a full reload shows it; the panel already had it from the response |
| 4.7 | `/crud/external` linked from `/crud` and navbar; unauthenticated users see "sign in to edit" | Read public, writes authenticated | Sign out → forms disabled, list still visible |

**Design notes**

- **Do not call your own Route Handler from a Server Component** (`STUDY-GUIDE.md` §9.1). Both the
  page and the handlers call `lib/remote/service.ts`; the page does not `fetch('/api/...')`.
- **Do not put `cache: 'no-store'` inside a `use cache` function.** The directive owns caching; the
  inner `fetch` should use defaults. Non-GET requests are not cached anyway. If a GET handler must
  stay dynamic, read `request.nextUrl` rather than adding a cache option.
- `updateTag` is Server-Action-only. From a Route Handler, expire immediately with
  `revalidateTag(tag, { expire: 0 })`, or use a `'max'` profile for deliberate SWR. Handler
  invalidation never refreshes an already-open page's client cache — the panel refreshes itself
  from the mutation response.
- `restful-api.dev` is a **shared public sandbox**: anyone can read or delete your objects. Never
  store personal data; the demo copy says so.
- `PUT` sends the full object. `PATCH` is only used for the stock toggle and sends the full `data`
  object. This turns a documented HTTP nuance into an observable bug if forgotten.
- Handler responses set `Cache-Control: no-store` so a CDN cannot serve one user's write result to
  another (`backend-for-frontend.md` §Access to protected resources). Errors use one shape:
  `{ error: { code, message, fields? } }`; never forward the remote body.
- **Body handling:** reject non-JSON with 415, `content-length > 16 KB` with 413, then Zod. This is
  a BFF for a browser; it does not need to accept uploads.
- **Origin check:** require `Origin` on mutations and compare its host to `Host`/`X-Forwarded-Host`;
  no Origin → 403. `curl` tests must send `-H "Origin: http://localhost:3000"`.
- The public `GET` handler reads `request.nextUrl.searchParams`; that request read is what keeps it
  from being prerendered. Do not remove it without replacing it with `connection()`.
- Read the nullable session **before** the cached remote fetch on the page, so `next build` never
  calls the remote. If the remote is down at request time, the page shows an error/empty state —
  never a build failure.
- `/crud/external` gets its own `loading.tsx` and `error.tsx`: the boundary handles a failed initial
  fetch, the panel handles per-request errors.
- The request log is a demo affordance, not production UI. It never logs cookies or tokens.

**Acceptance:** all five verbs work through the UI and `curl`; 401/403/404/413/415/429/502 paths are
visible and typed; a reload after a write shows persisted data; no secret reaches the client.

**Checkpoint:** build + `curl` matrix + manual browser matrix.

**Docs:** `01-getting-started/15-route-handlers.md`,
`03-api-reference/03-file-conventions/route.md`, `02-guides/backend-for-frontend.md`,
`02-guides/authentication.md` (Route Handlers section), `03-api-reference/04-functions/revalidateTag.md`.

---

### Phase 5 — Hardening, docs, and the final build

| Step | Do | Why |
|---|---|---|
| 5.1 | Security audit against §4: every action/handler re-checks; no raw rows to client; cookie flags; open redirect; rate limits; CSRF; body caps | The most common Next bug is an action without its own auth check |
| 5.2 | Accessibility pass: labels, `aria-describedby`, `aria-live`, focus after invalid submit, disabled pending buttons, `autoComplete` | Forms are the product |
| 5.3 | `STUDY-GUIDE.md`: add **§17 Auth & sessions** and **§18 CRUD end to end** after §16; update §15 coverage; extend Appendix A; update Contents and Appendix B change log | The guide is the reviewer; a feature that isn't in it isn't learned |
| 5.4 | `CLAUDE.md`: tree, components table, config/env notes (`.env.local`, `.data/`, `proxy.ts`), remove "No `.env` files are present"; update expected build surface | Keeps the next session accurate |
| 5.5 | `README.md`: env setup, DB path, register-a-user instructions, commands | Reproducibility |
| 5.6 | Final `npx tsc --noEmit` + `npm run lint`; **you run `npm run build` + `npm start`**; walk §6 | Build is the only prerender check |

**Numbering note:** §15 stays the coverage section because that is the reference you use. The two
new deep-dives are §17–18 after the cheat sheet; §15 will link to them. If you prefer coverage at
the very end, say so and I will renumber the two sections instead.

**Optional, later (not v1):** Vitest for `password.ts` / `token.ts` / `next-path.ts` /
`validation.ts`; Playwright for register→note→delete; `authInterrupts` + `forbidden()`; roles/admin;
password reset with a dev-only link; OAuth.

---

## 6. Manual verification matrix

| # | Action | Expected |
|---|---|---|
| 1 | `/dashboard/notes` signed out | 307 → `/login?next=%2Fdashboard%2Fnotes` |
| 2 | Register a user | Cookie set; `httpOnly`, `sameSite=lax`; redirect to `/dashboard` |
| 3 | Reload `/dashboard` | Still signed in; name in navbar |
| 4 | Wrong password ×6 | Generic error, then "too many attempts" |
| 5 | `?next=//attacker.invalid` after login | Stays on this origin |
| 6 | Create note | Redirect to detail; list shows it |
| 7 | Edit note | Detail shows new text; list order moves |
| 8 | Delete note | Row disappears; detail shows 404 UI |
| 9 | Open another user's note id | 404 UI; `curl -i` may show `200` + `noindex` (see §Phase 3) |
| 10 | Search/filter/paginate | URL is shareable; back button restores state |
| 11 | Change password | Other browser is signed out |
| 12 | Change email without current password | Rejected; with it, saved |
| 13 | Delete account | Notes + sessions gone; home page public |
| 14 | `curl -i /api/remote-objects` | 200 JSON |
| 15 | `curl -i -X POST` with `Origin` but no cookie | 401 JSON |
| 16 | `curl -i -X POST` with cookie but no `Origin` | 403 JSON |
| 17 | Create/edit/delete remote item in UI | Instant; persists after reload; log shows status |
| 18 | Remote delete twice | Second is 404 with a readable message |
| 19 | Kill network, submit | Banner + retry; no white screen |
| 20 | Restart the server | Users, notes, and sessions still there (DB file) |

Commands:

```bash
npx tsc --noEmit
npm run lint
npm run build          # you run this
npm start              # you run this
curl -i http://localhost:3000/api/health/db   # Phase 0 only; delete the route afterwards
curl -i http://localhost:3000/api/remote-objects
curl -i -X POST http://localhost:3000/api/remote-objects \
  -H "content-type: application/json" \
  -H "Origin: http://localhost:3000" \
  --cookie "session=..." \
  -d '{"name":"x"}'
```

---

## 7. What the study guide will gain

### New §17 Authentication & sessions

- Authentication vs session management vs authorization, in plain language.
- Password storage: salt, scrypt cost, constant-time compare, dummy verify, never trim.
- Opaque token + signed cookie + hashed DB row; why not JWT here.
- `cookies()` is async and write-only in actions/handlers; cookie flags; `__Host-`.
- DAL with `react.cache`; `requireUser` vs `getOptionalUser` vs `getSessionUser`.
- `proxy.ts` is optimistic; layouts are not boundaries; action-level checks.
- Login UX security: generic errors, rate limiting, open-redirect validation, POST logout.
- Settings mutations: re-auth for email/password, session revocation, cascade delete.
- The SQLite transaction rule: no `await` between `BEGIN` and `COMMIT`.

### New §18 CRUD end to end

- Server-first CRUD: form → action → validate → write → `updateTag` → redirect.
- `useActionState` (signature, returned errors, form reset).
- `useFormStatus` (nearest form, button inside it).
- `useOptimistic` (reducer, rollback, transition; return `{ok}` instead of throwing).
- URL state: `searchParams` Promise, `next/form`, pagination, empty state.
- Cache: `use cache` keyed by user id, tags, why cookies cannot be inside it, cache-key growth.
- Route Handler CRUD: verbs, `RouteContext`, status mapping, body caps, `no-store`.
- Remote API reality: timeout, typed errors, response validation, shared sandbox, PUT vs PATCH.
- The two-transport comparison table.

### Coverage and appendices

- §15: flip `useActionState`, `redirect()` after mutation, `useOptimistic`, Route Handler POST,
  `cookies()/headers()`, `proxy.ts`, auth in actions, `server-only` + DAL, env vars, `next/form`,
  `revalidateTag` (2-arg) to ✅; add rate limiting, session revocation, external API CRUD, and
  body/content-type validation rows.
- Appendix A: add `authentication-with-cache-components.md`, `data-security.md`,
  `server-actions.md`, `route.md`, `proxy.md`, `form.md`.
- Appendix B: add a change-log row for every new feature and every gotcha we demonstrate.
- Expected build surface: auth pages `◐`, dashboard `◐`, notes `◐`, external `◐`, `/crud` `○`,
  API handlers `ƒ`.

---

## 8. Risks and mitigations

| Risk | Likelihood | Mitigation |
|---|---|---|
| `node:sqlite` fails inside the Next/Turbopack bundle | Low–medium | Phase 0 spike + build before any feature; fallback JSON store behind the same DAL |
| `@types/node@20` lacks `node:sqlite` types | Certain | Upgrade to `^24` (Phase 0.1) |
| OneDrive locks `-wal`/`-shm` and SQLite reports busy | Medium | `busy_timeout=5000`; `DATABASE_PATH` override to `%LOCALAPPDATA%`; document the symptom |
| `cacheComponents` rejects `cookies()`/`searchParams` outside Suspense | Certain if forgotten | Every read lives inside a Suspense-wrapped component; build checkpoint catches it |
| `updateTag` used in a Route Handler | Certain if forgotten | Handlers use `revalidateTag(tag, { expire: 0 })` / `revalidatePath`; review rule |
| `await` inside a SQLite transaction lets another request join it | Medium if forgotten | Hash/validate first; only synchronous statements between `BEGIN` and `COMMIT`; review rule |
| Proxy ↔ DAL redirect loop on a revoked cookie | Medium | Proxy gates `/dashboard` only; auth pages never redirect away; DAL redirects once |
| Navbar DB read errors blank every page | Medium | `getOptionalUser` catches and logs; `requireUser` stays strict |
| `Secure` cookie under `npm start` on http://localhost | Medium | Test under `npm start`; if rejected, set `COOKIE_SECURE=false` for local checks and document |
| scrypt 128 MB per hash is heavy on a small machine | Low | Constant in one place; fall back to `N=65536` (64 MB) if login feels slow; rate limiting caps concurrent attempts |
| Public sandbox API objects disappear | Medium | Treat 404 as normal; demo copy warns; retry/read path |
| Cache-key growth from arbitrary search terms | Low | `q` capped at 100; `cacheLife('minutes')` evicts; documented trade-off |
| Note detail returns 200 after streaming | Certain | Matrix says "404 UI"; explain `noindex`; true 404 requires blocking, which we avoid |
| Navbar overflow after adding links | Certain | `DemoMenu` groups demos; primary links stay short |
| Build cannot run in this sandbox | Certain | Checkpoints ask you to run `npm run build`; I do `tsc` + lint + static reasoning |
| Replacing the existing `/dashboard` demo content | Expected | Documented in the guide; it becomes the real authenticated area |

---

## 9. Out of scope (v1)

OAuth/social login, email verification, password-reset email delivery, 2FA/WebAuthn, roles and
admin UI, file/image upload, multi-tenancy, payments, test runner setup, and deployment hardening
beyond cookie flags + rate-limit notes. Password reset via a dev-only link, Vitest, and
roles/admin are explicitly deferred.

---

## 10. Best-practice checklist

Use this before calling a phase done. Each line is a check, not a suggestion.

**Sessions and passwords**
- [ ] Session cookie is `httpOnly`, `secure` in production, `sameSite=lax`, `path=/`, with expiry.
- [ ] Session token is 32 random bytes; only its SHA-256 is stored.
- [ ] Signature verification is timing-safe; malformed tokens are rejected, not repaired.
- [ ] Login rotates the session; logout deletes the row; password change revokes other sessions.
- [ ] scrypt params are stored alongside the hash so they can be upgraded.
- [ ] Unknown email still pays the dummy-verify cost; login errors are generic.
- [ ] Passwords are never trimmed, logged, or returned.

**Authorization and input**
- [ ] Every Server Action and Route Handler re-checks the session itself.
- [ ] Every user-data query includes `user_id`; deletes check `changes`.
- [ ] Cross-user access returns 404, not 403.
- [ ] Zod validates `FormData` and JSON; `user_id` is never accepted from the client.
- [ ] `LIKE` search escapes `%` and `_`; all SQL uses parameters.
- [ ] Text is rendered through React, never `dangerouslySetInnerHTML`.

**Mutations and caching**
- [ ] Order is authorize → validate → write → invalidate → redirect.
- [ ] `updateTag` is used only in Server Actions; handlers use `revalidateTag`/`revalidatePath`.
- [ ] `updateTag`/`revalidatePath` run before `redirect`.
- [ ] `use cache` functions never call `cookies()`, `headers()`, or `searchParams`.
- [ ] Optimistic actions return `{ok:false}` for handled errors instead of throwing.
- [ ] `redirect()` and `notFound()` are never wrapped in `try/catch`.
- [ ] No secrets or raw rows in cache keys, tags, or client props.

**HTTP and remote**
- [ ] Route Handler mutations require `Origin` or a same-origin `Sec-Fetch-Site`; otherwise 403.
- [ ] `content-type` and body size are checked before parsing.
- [ ] Remote calls have a timeout; status codes map to typed errors; responses are parsed.
- [ ] `Cache-Control: no-store` on authenticated/write responses.
- [ ] `retryAfter` is surfaced on 429.

**UX and accessibility**
- [ ] Every input has a label; every error is linked with `aria-describedby`.
- [ ] Status messages use `aria-live="polite"`; pending buttons are disabled.
- [ ] `autoComplete` is correct for name/email/current-password/new-password.
- [ ] Empty, loading, and error states exist for every data view.
- [ ] Auth/dashboard pages are `noindex`.

**Operations and docs**
- [ ] `.env.local` is gitignored; `.env.example` is committed; missing secret fails fast.
- [ ] `.data/` is gitignored; `DATABASE_PATH` is documented.
- [ ] `PRAGMA user_version` migrations run once; `foreign_keys` is set per connection.
- [ ] No `await` inside a transaction.
- [ ] `tsc` and lint are clean; the build table matches expectations.
- [ ] STUDY-GUIDE, CLAUDE.md, README, and the change log are updated.

---

## 11. What changed in this review

The first draft was directionally right. This revision fixes:

1. **Email change now requires the current password** (account-takeover path).
2. **scrypt raised from `N=16384` (16 MB) to `N=131072` (128 MB, OWASP's target)**, with a
   documented 64 MB fallback for slow machines.
3. **Transaction rule added:** no `await` between `BEGIN` and `COMMIT`; hash/validate first.
4. **Auth pages now read `searchParams` inside Suspense**, with a static shell.
5. **Navbar DB failures no longer blank public pages** (`getOptionalUser` catches, `requireUser`
   does not).
6. **OneDrive/SQLite lock risk** documented, with `DATABASE_PATH` escape hatch and `busy_timeout`.
7. **`user_version` migrations** replace bare `CREATE TABLE IF NOT EXISTS`.
8. **Note detail status corrected:** 404 UI, often HTTP 200 + `noindex`; matrix no longer claims
   a 404 status.
9. **Account deletion no longer calls `updateTag`** (re-render after the user is gone).
10. **Route Handler body/content-type caps** and an explicit `Origin` requirement added.
11. **`cache: 'no-store'` removed from inside `use cache`**; caching ownership clarified.
12. **Best-practice checklist, glossary, request flow, and build symbols** added for readability.

---

## 12. Next step

Phase 0, then stop at the first build checkpoint:

1. Add `zod`, `server-only`, `@types/node@^24`.
2. Create `.env.local` + `.env.example`, `.data/` ignore rule.
3. Write `lib/db.ts` with PRAGMAs, `user_version`, `globalThis` singleton.
4. Add the temporary `/api/health/db` spike (select, parameterized insert, rollback, count).
5. Run `npx tsc --noEmit` and `npm run lint`.
6. Ask you to run `npm run build` and `curl /api/health/db`.

If that passes, Phase 1 starts immediately. If `node:sqlite` fails the bundle, we swap the storage
adapter before writing any auth code.
