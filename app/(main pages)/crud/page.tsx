import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "CRUD",
  description:
    "Two CRUD flavours in one app: Server Actions against SQLite, and (next) Route Handlers against a remote API.",
};

const comparison = [
  {
    label: "Mutation path",
    notes: "Server Action + <form>",
    external: "Route Handler + fetch",
  },
  {
    label: "Validation",
    notes: "Zod inside the action",
    external: "Zod inside the handler",
  },
  {
    label: "Cache",
    notes: "use cache keyed by user id + cacheTag + updateTag",
    external: "short use cache + revalidateTag",
  },
  {
    label: "Authorization",
    notes: "every action re-checks the session",
    external: "every write handler re-checks the session",
  },
  {
    label: "Failure UX",
    notes: "inline field errors, optimistic rollback",
    external: "HTTP status → typed error → banner",
  },
  {
    label: "Status",
    notes: "built",
    external: "Phase 4",
  },
];

export default function CrudPage() {
  return (
    <div className="space-y-10">
      <header className="space-y-3">
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-muted">
          Demo hub
        </p>
        <h1 className="page-heading">CRUD, twice</h1>
        <p className="max-w-3xl text-muted">
          The same create/read/update/delete problem, solved twice with
          different transports. Notes use Server Actions and SQLite. The
          external inventory will use Route Handlers and{" "}
          <code className="text-foreground">api.restful-api.dev</code>. Comparing
          them is the point: the transport changes, the rules do not.
        </p>
      </header>

      <section aria-labelledby="flavours-heading" className="space-y-4 mt-2">
        <h2
          id="flavours-heading"
          className="text-xl font-semibold text-foreground"
        >
          The two flavours
        </h2>

        <div className="grid gap-4 md:grid-cols-2">
          <article className="flex flex-col rounded-xl border border-border bg-card p-6 shadow-sm">
            <h3 className="text-lg font-semibold text-foreground">
              Notes — Server Actions + SQLite
            </h3>
            <p className="mt-2 flex-1 text-sm text-muted">
              A form posts to a Server Action. The action re-checks the session,
              validates with Zod, writes with a{" "}
              <code>user_id</code> condition, expires one cache tag, and
              redirects. The list uses optimistic delete and status toggles.
            </p>
            <Link
              href="/dashboard/notes"
              className="mt-4 inline-block text-sm font-medium text-primary hover:underline"
            >
              Open notes →
            </Link>
            <p className="mt-1 text-xs text-muted">
              Sign in first; the proxy sends you to /login and back.
            </p>
          </article>

          <article className="flex flex-col rounded-xl border border-dashed border-border p-6">
            <h3 className="text-lg font-semibold text-muted">
              External inventory — Route Handlers (Phase 4)
            </h3>
            <p className="mt-2 flex-1 text-sm text-muted">
              A client panel calls your own <code>/api/remote-objects</code>{" "}
              handlers, which hold the session check and the remote API key.
              The browser never talks to the third-party API directly, and the
              request log makes every status code visible.
            </p>
            <p className="mt-4 text-sm font-medium text-muted">
              Not built yet — this card becomes a link in Phase 4.
            </p>
          </article>
        </div>
      </section>

      <section aria-labelledby="comparison-heading" className="space-y-4 mt-2">
        <h2
          id="comparison-heading"
          className="text-xl font-semibold text-foreground"
        >
          Side by side
        </h2>

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">
              Notes CRUD compared with the planned external CRUD
            </caption>
            <thead className="bg-card text-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Aspect
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Notes (built)
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  External (Phase 4)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {comparison.map((row) => (
                <tr key={row.label}>
                  <th
                    scope="row"
                    className="px-4 py-3 font-medium text-foreground"
                  >
                    {row.label}
                  </th>
                  <td className="px-4 py-3 text-muted">{row.notes}</td>
                  <td className="px-4 py-3 text-muted">{row.external}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="try-heading" className="space-y-4 mt-2">
        <h2 id="try-heading" className="text-xl font-semibold text-foreground">
          Try this
        </h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm text-muted">
          <li>Sign in, open Notes, and create one. You land on its detail page.</li>
          <li>
            Go back to the list. The new note is there immediately: the action
            expired the <code>notes:&lt;userId&gt;</code> tag before redirecting.
          </li>
          <li>
            Search for a word, then copy the URL into a new tab. The result is
            the same: search, filter, and page live in the URL.
          </li>
          <li>
            Publish a note. The badge flips before the server answers, then the
            re-render confirms it.
          </li>
          <li>
            Delete a note. The row disappears at once. With the network throttled
            and the action failing, the row comes back and the message explains
            why.
          </li>
          <li>
            Open a note id that belongs to another account. You get the same
            404 as a note that never existed.
          </li>
        </ol>
      </section>

      <section aria-labelledby="gotchas-heading" className="space-y-3 mt-2">
        <h2
          id="gotchas-heading"
          className="text-xl font-semibold text-foreground"
        >
          Gotchas worth remembering
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-sm text-muted">
          <li>
            Every query filters by <code>user_id</code>. Ownership is a SQL
            condition, not an <code>if</code> that can be forgotten.
          </li>
          <li>
            Search terms are capped and <code>%</code>/<code>_</code> are escaped
            for <code>LIKE … ESCAPE &apos;\&apos;</code>.
          </li>
          <li>
            Each distinct <code>q</code>/<code>status</code>/<code>page</code>{" "}
            combination is a cache entry; <code>cacheLife(&quot;minutes&quot;)</code>{" "}
            evicts them. A heavy-search app would cache by user and filter in
            memory instead.
          </li>
          <li>
            <code>updateTag</code> is Server-Action-only. Phase 4&apos;s Route
            Handlers use <code>revalidateTag</code>.
          </li>
          <li>
            A failed optimistic action returns{" "}
            <code>{"{ ok: false, message }"}</code>; throwing would skip the
            rollback and show the error boundary.
          </li>
          <li>
            A <code>notFound()</code> reached after streaming starts renders the
            404 UI with HTTP 200 and a <code>noindex</code> tag.
          </li>
        </ul>
      </section>

      <p className="text-sm text-muted">
        The full walkthrough lives in <code>STUDY-GUIDE.md</code> §18.
      </p>
    </div>
  );
}
