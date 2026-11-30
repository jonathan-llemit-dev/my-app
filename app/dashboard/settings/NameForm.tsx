"use client";

import { useActionState } from "react";
import { Field } from "@/components/auth/Field";
import { FormMessage } from "@/components/auth/FormMessage";
import { SubmitButton } from "@/components/auth/SubmitButton";
import { updateNameAction } from "./actions";
import { INITIAL_SETTINGS_FORM_STATE } from "./form-state";

/**
 * Name only. It is shown in the navbar, but it is not an identity key, so it
 * does not ask for the password again.
 *
 * The form is uncontrolled. React requests a native form reset whenever a
 * function action is submitted; `onReset` cancels it so a failed attempt keeps
 * what was typed. `key={state.resetKey}` remounts the form only after a
 * success, which restores the server-rendered `defaultValue`.
 */
export default function NameForm({ name }: { name: string }) {
  const [state, formAction] = useActionState(
    updateNameAction,
    INITIAL_SETTINGS_FORM_STATE,
  );

  return (
    <form
      key={state.resetKey ?? "name"}
      action={formAction}
      onReset={(event) => event.preventDefault()}
      className="space-y-4"
    >
      <FormMessage
        message={state.success ?? state.message}
        tone={state.success ? "success" : "error"}
      />

      <Field
        id="settings-name"
        label="Name"
        name="name"
        autoComplete="name"
        defaultValue={state.values?.name ?? name}
        error={state.errors?.name?.[0]}
        hint="Shown in the navbar and on your dashboard."
        required
        maxLength={80}
      />

      <SubmitButton label="Save name" pendingLabel="Saving…" />
    </form>
  );
}
