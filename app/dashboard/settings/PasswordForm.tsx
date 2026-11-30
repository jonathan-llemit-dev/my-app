"use client";

import { useActionState } from "react";
import { Field } from "@/components/auth/Field";
import { FormMessage } from "@/components/auth/FormMessage";
import { SubmitButton } from "@/components/auth/SubmitButton";
import { changePasswordAction } from "./actions";
import { INITIAL_SETTINGS_FORM_STATE } from "./form-state";

/**
 * A successful change re-hashes the password and revokes every other session
 * in one transaction. The form remounts on success (new `resetKey`), so all
 * three password inputs are cleared; on an error the key is unchanged and the
 * typed values stay put.
 */
export default function PasswordForm() {
  const [state, formAction] = useActionState(
    changePasswordAction,
    INITIAL_SETTINGS_FORM_STATE,
  );

  return (
    <form
      key={state.resetKey ?? "password"}
      action={formAction}
      onReset={(event) => event.preventDefault()}
      className="space-y-4"
    >
      <FormMessage
        message={state.success ?? state.message}
        tone={state.success ? "success" : "error"}
      />

      <Field
        id="settings-current-password"
        label="Current password"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        error={state.errors?.currentPassword?.[0]}
        required
        maxLength={128}
      />

      <Field
        id="settings-new-password"
        label="New password"
        name="newPassword"
        type="password"
        autoComplete="new-password"
        error={state.errors?.newPassword?.[0]}
        hint="8–128 characters, with at least one letter and one number."
        required
        maxLength={128}
      />

      <Field
        id="settings-confirm-password"
        label="Confirm new password"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        error={state.errors?.confirmPassword?.[0]}
        required
        maxLength={128}
      />

      <SubmitButton label="Change password" pendingLabel="Changing password…" />
    </form>
  );
}
