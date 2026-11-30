import type { FieldErrors } from "@/lib/validation";

/**
 * The value `useActionState` keeps between settings submissions.
 *
 * - `success` and `resetKey` are only set after a successful write. A new
 *   `resetKey` is the signal that remounts the form, which clears password
 *   fields. The forms are uncontrolled, and each cancels the native reset that
 *   React requests when a function action is submitted (`onReset`), so an
 *   error keeps exactly what the user typed.
 * - `values` carries back only what was validated, never a password.
 */
export type SettingsFormState = {
  errors?: FieldErrors;
  message?: string;
  success?: string;
  values?: {
    name?: string;
    email?: string;
  };
  resetKey?: string;
};

export const INITIAL_SETTINGS_FORM_STATE: SettingsFormState = {};
