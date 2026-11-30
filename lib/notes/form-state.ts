import type { FieldErrors } from "@/lib/validation";
import type { NoteStatus } from "./types";

/**
 * The value `useActionState` keeps for the note form. `values` carries back
 * only what was typed (never anything derived from another user's row), so a
 * failed validation can restore the form.
 */
export type NoteFormState = {
  errors?: FieldErrors;
  message?: string;
  values?: {
    title?: string;
    body?: string;
    status?: NoteStatus;
  };
};

export const INITIAL_NOTE_FORM_STATE: NoteFormState = {};
