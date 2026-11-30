import type { ReactNode } from "react";

type SectionProps = {
  id: string;
  title: string;
  description: string;
  tone?: "default" | "danger";
  children: ReactNode;
};

/**
 * One card per settings concern. `aria-labelledby` points at the heading, so a
 * screen reader can jump between the sections by heading and stay oriented.
 */
export default function Section({
  id,
  title,
  description,
  tone = "default",
  children,
}: SectionProps) {
  return (
    <section
      aria-labelledby={`${id}-heading`}
      className={`rounded-xl border bg-card p-6 shadow-sm ${
        tone === "danger" ? "border-danger/40" : "border-border"
      }`}
    >
      <header className="mb-5">
        <h2
          id={`${id}-heading`}
          className="text-lg font-semibold text-foreground"
        >
          {title}
        </h2>
        <p className="mt-1 text-sm text-muted">{description}</p>
      </header>

      <div className="space-y-5">{children}</div>
    </section>
  );
}
