"use client";

import { useActionState } from "react";
import { Field } from "@/components/auth/Field";
import { FormMessage } from "@/components/auth/FormMessage";
import { SubmitButton } from "@/components/auth/SubmitButton";
import { updateEmailAction } from "./actions";
import { INITIAL_SETTINGS_FORM_STATE } from "./form-state";

/**
 * Changing the email is an account-takeover path: whoever controls the email
 * controls password resets. A stolen session is therefore not enough — the
 * current password is verified again on the server.
 */
export default function EmailForm({ email }: { email: string }) {
  const [state, formAction] = useActionState(
    updateEmailAction,
    INITIAL_SETTINGS_FORM_STATE,
  );

  return (
    <form
      key={state.resetKey ?? "email"}
      action={formAction}
      onReset={(event) => event.preventDefault()}
      className="space-y-4"
    >
      <FormMessage
        message={state.success ?? state.message}
        tone={state.success ? "success" : "error"}
      />

      <Field
        id="settings-email"
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        defaultValue={state.values?.email ?? email}
        error={state.errors?.email?.[0]}
        required
        maxLength={254}
      />

      <Field
        id="settings-email-password"
        label="Current password"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        error={state.errors?.currentPassword?.[0]}
        hint="Required because the email is how you sign in."
        required
        maxLength={128}
      />

      <SubmitButton label="Change email" pendingLabel="Changing email…" />
    </form>
  );
}
