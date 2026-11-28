import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Rendering concepts",
  description:
    "Static generation, incremental regeneration, and where dynamic rendering fits — with isolated demos.",
};

// Two isolated demos, one comparison. The pages themselves are self-contained;
// this hub only exists so the navbar has a single entry point and so the
// spectrum is visible in one place.
const demos = [
  {
    href: "/rendering/ssg",
    title: "Static Site Generation",
    badge: "○ Static",
    summary:
      "Rendered once during next build. Every visitor gets the same HTML, and only a new deploy changes it.",
    code: 'cacheLife("max")',
  },
  {
    href: "/rendering/isr",
    title: "Incremental Static Regeneration",
    badge: "○ Static + timer",
    summary:
      "Rendered once, then rebuilt in the background on a timer. The first request after expiry gets the stale copy.",
    code: "cacheLife({ revalidate: 10 })",
  },
];

export default function RenderingPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header>
        <h1 className="page-heading">Rendering concepts</h1>
        <p className="mt-2 max-w-2xl text-muted">
          With <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">cacheComponents: true</code>,
          &quot;static&quot;, &quot;ISR&quot; and &quot;dynamic&quot; are not three
          configuration flags — they are three outcomes of asking one question:
          <em> does this output depend on the request?</em> If it does not, it is
          cached and prerendered; if it does, it is rendered per request.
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
              <th scope="col" className="px-4 py-3 font-medium">Property</th>
              <th scope="col" className="px-4 py-3 font-medium">Static (SSG)</th>
              <th scope="col" className="px-4 py-3 font-medium">ISR</th>
              <th scope="col" className="px-4 py-3 font-medium">Dynamic (SSR)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-muted">
            <tr>
              <td className="px-4 py-3 text-foreground">Prerendered at build</td>
              <td className="px-4 py-3">Yes</td>
              <td className="px-4 py-3">Yes</td>
              <td className="px-4 py-3">No</td>
            </tr>
            <tr>
              <td className="px-4 py-3 text-foreground">Rebuilt when</td>
              <td className="px-4 py-3">You deploy</td>
              <td className="px-4 py-3">Timer expires (background)</td>
              <td className="px-4 py-3">Every request</td>
            </tr>
            <tr>
              <td className="px-4 py-3 text-foreground">Request APIs allowed</td>
              <td className="px-4 py-3">No</td>
              <td className="px-4 py-3">Not inside the cache scope</td>
              <td className="px-4 py-3">Yes</td>
            </tr>
            <tr>
              <td className="px-4 py-3 text-foreground">Expressed by</td>
              <td className="px-4 py-3 font-mono text-xs">use cache + cacheLife(&quot;max&quot;)</td>
              <td className="px-4 py-3 font-mono text-xs">use cache + cacheLife(revalidate)</td>
              <td className="px-4 py-3 font-mono text-xs">no cache scope</td>
            </tr>
            <tr>
              <td className="px-4 py-3 text-foreground">Build table</td>
              <td className="px-4 py-3">○</td>
              <td className="px-4 py-3">○ + Revalidate column</td>
              <td className="px-4 py-3">ƒ</td>
            </tr>
          </tbody>
        </table>
      </section>

      <p className="text-sm text-muted">
        The dynamic column is already demonstrated elsewhere in this app:{" "}
        <Link href="/products/1" className="font-medium text-primary hover:underline">
          /products/[id]
        </Link>{" "}
        streams an uncached read inside <code className="rounded bg-border px-1.5 py-0.5 text-xs text-foreground">&lt;Suspense&gt;</code>, and{" "}
        <Link href="/api/students" className="font-medium text-primary hover:underline">
          /api/students
        </Link>{" "}
        is rendered per request because it reads the URL.
      </p>
    </div>
  );
}
