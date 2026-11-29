"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Field } from "@/components/auth/Field";
import { FormMessage } from "@/components/auth/FormMessage";
import { SubmitButton } from "@/components/auth/SubmitButton";
import { loginAction } from "@/lib/auth/actions";
import { INITIAL_AUTH_FORM_STATE } from "@/lib/auth/form-state";

export default function LoginForm({ next }: { next: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [state, formAction] = useActionState(
    loginAction,
    INITIAL_AUTH_FORM_STATE,
  );

  return (
    <form action={formAction} className="mt-6 space-y-4">
      <input type="hidden" name="next" value={next} />

      <FormMessage message={state.message} />

      <Field
        id="login-email"
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        value={email}
        onChange={setEmail}
        error={state.errors?.email?.[0]}
        required
        autoFocus
        maxLength={254}
      />

      <Field
        id="login-password"
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={setPassword}
        error={state.errors?.password?.[0]}
        required
        maxLength={128}
      />

      <SubmitButton label="Sign in" pendingLabel="Signing in…" />

      <p className="text-sm text-muted">
        No account?{" "}
        <Link
          href={`/register?next=${encodeURIComponent(next)}`}
          className="font-medium text-primary hover:underline"
        >
          Create one
        </Link>
      </p>
    </form>
  );
}
