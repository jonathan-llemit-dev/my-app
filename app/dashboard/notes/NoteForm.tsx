"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field } from "@/components/auth/Field";
import { FormMessage } from "@/components/auth/FormMessage";
import { SubmitButton } from "@/components/auth/SubmitButton";
import { createNoteAction, updateNoteAction } from "@/lib/notes/actions";
import { INITIAL_NOTE_FORM_STATE } from "@/lib/notes/form-state";
import type { NoteDto } from "@/lib/notes/types";

/**
 * One form for create and edit; the hidden `id` field is the only difference in
 * what gets submitted. The inputs are uncontrolled and the form cancels React's
 * automatic submit reset, so a validation error keeps exactly what was typed.
 * A successful action redirects, so there is nothing to reset.
 */
export default function NoteForm({ note }: { note?: NoteDto }) {
  const isEdit = Boolean(note);
  const [state, formAction] = useActionState(
    isEdit ? updateNoteAction : createNoteAction,
    INITIAL_NOTE_FORM_STATE,
  );

  return (
    <form
      action={formAction}
      onReset={(event) => event.preventDefault()}
      className="space-y-5"
    >
      <FormMessage message={state.message} tone="error" />

      {note ? <input type="hidden" name="id" value={note.id} /> : null}

      <Field
        id="note-title"
        label="Title"
        name="title"
        defaultValue={state.values?.title ?? note?.title ?? ""}
        error={state.errors?.title?.[0]}
        required
        maxLength={120}
        autoFocus={!isEdit}
      />

      <TextareaField
        id="note-body"
        label="Body"
        name="body"
        rows={12}
        defaultValue={state.values?.body ?? note?.body ?? ""}
        error={state.errors?.body?.[0]}
        hint="Plain text. Line breaks are preserved and nothing is interpreted as HTML."
        maxLength={5000}
      />

      <StatusSelect
        defaultValue={state.values?.status ?? note?.status ?? "draft"}
        error={state.errors?.status?.[0]}
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-48">
          <SubmitButton
            label={isEdit ? "Save changes" : "Create note"}
            pendingLabel={isEdit ? "Saving…" : "Creating…"}
          />
        </div>
        <Link
          href={note ? `/dashboard/notes/${note.id}` : "/dashboard/notes"}
          className="text-sm font-medium text-muted hover:text-foreground"
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}

function TextareaField({
  id,
  label,
  name,
  rows,
  defaultValue,
  error,
  hint,
  maxLength,
}: {
  id: string;
  label: string;
  name: string;
  rows: number;
  defaultValue: string;
  error?: string;
  hint?: string;
  maxLength: number;
}) {
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy =
    [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") ||
    undefined;

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-foreground">
        {label}
      </label>
      <textarea
        id={id}
        name={name}
        rows={rows}
        defaultValue={defaultValue}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`w-full rounded-md border bg-background px-3 py-2 text-sm text-foreground outline-none transition-colors placeholder:text-muted focus:ring-2 focus:ring-ring ${
          error
            ? "border-danger focus:border-danger"
            : "border-border focus:border-primary"
        }`}
      />
      {hint ? (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function StatusSelect({
  defaultValue,
  error,
}: {
  defaultValue: "draft" | "published";
  error?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor="note-status"
        className="block text-sm font-medium text-foreground"
      >
        Status
      </label>
      <select
        id="note-status"
        name="status"
        defaultValue={defaultValue}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "note-status-error" : undefined}
        className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-ring"
      >
        <option value="draft">Draft — not finished yet</option>
        <option value="published">Published — marked as finished</option>
      </select>
      {error ? (
        <p id="note-status-error" className="text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
