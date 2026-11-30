"use client";

import { useFormStatus } from "react-dom";

type SubmitButtonProps = {
  label: string;
  pendingLabel: string;
  tone?: "primary" | "danger";
  disabled?: boolean;
};

// Rendered inside the form so `useFormStatus` can read the nearest ancestor.
export function SubmitButton({
  label,
  pendingLabel,
  tone = "primary",
  disabled = false,
}: SubmitButtonProps) {
  const { pending } = useFormStatus();

  const toneClass =
    tone === "danger"
      ? "bg-danger text-danger-fg hover:bg-danger-hover"
      : "bg-primary text-primary-fg hover:bg-primary-hover";

  return (
    <button
      type="submit"
      disabled={pending || disabled}
      className={`w-full rounded-md px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60 ${toneClass}`}
    >
      {pending ? pendingLabel : label}
    </button>
  );
}
