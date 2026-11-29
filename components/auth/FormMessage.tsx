type FormMessageProps = {
  message?: string;
  tone?: "error" | "info";
};

export function FormMessage({ message, tone = "error" }: FormMessageProps) {
  if (!message) return null;

  return (
    <p
      role="status"
      aria-live="polite"
      className={
        tone === "error"
          ? "rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger"
          : "rounded-md border border-border bg-background px-3 py-2 text-sm text-muted"
      }
    >
      {message}
    </p>
  );
}
