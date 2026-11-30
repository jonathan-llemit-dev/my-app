"use client";

import { useActionState } from "react";
import { Field } from "@/components/auth/Field";
import { FormMessage } from "@/components/auth/FormMessage";
import { SubmitButton } from "@/components/auth/SubmitButton";
import { deleteAccountAction } from "./actions";
import { INITIAL_SETTINGS_FORM_STATE } from "./form-state";

/**
 * Two locks, on purpose: the current password proves it is you, and the typed
 * word DELETE proves the click was deliberate. On success the action clears the
 * cookie and redirects home, so this form never renders a success state.
 */
export default function DeleteAccountForm({ email }: { email: string }) {
  const [state, formAction] = useActionState(
    deleteAccountAction,
    INITIAL_SETTINGS_FORM_STATE,
  );

  return (
    <form
      key={state.resetKey ?? "delete"}
      action={formAction}
      onReset={(event) => event.preventDefault()}
      className="space-y-4"
    >
      <FormMessage message={state.message} tone="error" />

      <p className="text-sm text-muted">
        This permanently deletes{" "}
        <span className="font-medium text-foreground">{email}</span>, every
        session, and every note. It cannot be undone.
      </p>

      <Field
        id="settings-delete-password"
        label="Current password"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        error={state.errors?.currentPassword?.[0]}
        required
        maxLength={128}
      />

      <Field
        id="settings-delete-confirm"
        label="Type DELETE to confirm"
        name="confirm"
        autoComplete="off"
        error={state.errors?.confirm?.[0]}
        hint="Capitals matter."
        required
      />

      <SubmitButton
        label="Delete my account"
        pendingLabel="Deleting…"
        tone="danger"
      />
    </form>
  );
}
