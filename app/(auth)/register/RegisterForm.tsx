"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Field } from "@/components/auth/Field";
import { FormMessage } from "@/components/auth/FormMessage";
import { SubmitButton } from "@/components/auth/SubmitButton";
import { registerAction } from "@/lib/auth/actions";
import { INITIAL_AUTH_FORM_STATE } from "@/lib/auth/form-state";

export default function RegisterForm({ next }: { next: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [state, formAction] = useActionState(
    registerAction,
    INITIAL_AUTH_FORM_STATE,
  );

  return (
    <form action={formAction} className="mt-6 space-y-4">
      <input type="hidden" name="next" value={next} />

      <FormMessage message={state.message} />

      <Field
        id="register-name"
        label="Name"
        name="name"
        autoComplete="name"
        value={name}
        onChange={setName}
        error={state.errors?.name?.[0]}
        required
        autoFocus
        maxLength={80}
      />

      <Field
        id="register-email"
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        value={email}
        onChange={setEmail}
        error={state.errors?.email?.[0]}
        required
        maxLength={254}
      />

      <Field
        id="register-password"
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        value={password}
        onChange={setPassword}
        error={state.errors?.password?.[0]}
        hint="At least 8 characters, with a letter and a number."
        required
        maxLength={128}
      />

      <Field
        id="register-confirm-password"
        label="Confirm password"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        value={confirmPassword}
        onChange={setConfirmPassword}
        error={state.errors?.confirmPassword?.[0]}
        required
        maxLength={128}
      />

      <SubmitButton
        label="Create account"
        pendingLabel="Creating account…"
      />

      <p className="text-sm text-muted">
        Already have an account?{" "}
        <Link
          href={`/login?next=${encodeURIComponent(next)}`}
          className="font-medium text-primary hover:underline"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}
