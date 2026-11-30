import Link from "next/link";
import Form from "next/form";
import { notesHref } from "@/lib/notes/query";
import type { NoteStatusFilter } from "@/lib/notes/types";

const STATUS_FILTERS: Array<{ value: NoteStatusFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "draft", label: "Drafts" },
  { value: "published", label: "Published" },
];

/**
 * `<Form>` with a string `action` is a GET form with two bonuses: it prefetches
 * the destination's shared UI, and submitting navigates on the client instead of
 * doing a full reload. The URL stays the source of truth, so a search result is
 * shareable and the back button restores it.
 */
export default function NotesSearch({
  q,
  status,
}: {
  q: string;
  status: NoteStatusFilter;
}) {
  return (
    <div className="space-y-3">
      <Form
        action="/dashboard/notes"
        className="flex flex-col gap-2 sm:flex-row"
      >
        {/* Submitting the search keeps the active filter. */}
        <input type="hidden" name="status" value={status} />

        <div className="flex-1">
          <label htmlFor="notes-q" className="sr-only">
            Search notes
          </label>
          <input
            id="notes-q"
            name="q"
            type="search"
            defaultValue={q}
            maxLength={100}
            placeholder="Search title or body…"
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none transition-colors placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-ring"
          />
        </div>

        <button
          type="submit"
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-fg transition-colors hover:bg-primary-hover"
        >
          Search
        </button>

        {q || status !== "all" ? (
          <Link
            href="/dashboard/notes"
            className="self-center px-2 text-sm font-medium text-muted hover:text-foreground"
          >
            Clear
          </Link>
        ) : null}
      </Form>

      <nav aria-label="Filter notes by status" className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((filter) => {
          const active = status === filter.value;

          return (
            <Link
              key={filter.value}
              href={notesHref({ q, status: filter.value })}
              aria-current={active ? "page" : undefined}
              className={`rounded-full border px-3 py-1 text-sm font-medium transition-colors ${
                active
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border text-muted hover:border-primary hover:text-foreground"
              }`}
            >
              {filter.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
