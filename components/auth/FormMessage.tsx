type FormMessageProps = {
  message?: string;
  tone?: "error" | "info" | "success";
};

export function FormMessage({ message, tone = "error" }: FormMessageProps) {
  if (!message) return null;

  const toneClass =
    tone === "error"
      ? "border-danger/40 bg-danger/10 text-danger"
      : tone === "success"
        ? "border-success/40 bg-success/10 text-success"
        : "border-border bg-background text-muted";

  return (
    <p
      role="status"
      aria-live="polite"
      className={`rounded-md border px-3 py-2 text-sm ${toneClass}`}
    >
      {message}
    </p>
  );
}
