"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/dal";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  consumeReauthLimit,
  formatRetryAfter,
} from "@/lib/auth/rate-limit";
import {
  clearSessionCookie,
  revokeOtherSessions,
  touchSession,
} from "@/lib/auth/session";
import {
  deleteUser,
  findUserById,
  isUniqueEmailError,
  updatePasswordAndRevokeOtherSessions,
  updateUserEmail,
  updateUserName,
} from "@/lib/auth/users";
import {
  changePasswordSchema,
  deleteAccountSchema,
  readFormString,
  toFieldErrors,
  updateEmailSchema,
  updateNameSchema,
} from "@/lib/validation";
import type { SettingsFormState } from "./form-state";

const CHECK_FIELDS = "Check the highlighted fields.";

/**
 * `resetKey` is what remounts a settings form to clear its inputs. Only a
 * success may change it: an error must keep the user's typed values, so every
 * failed return copies the previous key forward.
 */
function keepFormState(
  previousState: SettingsFormState,
  next: SettingsFormState,
): SettingsFormState {
  return { ...next, resetKey: previousState.resetKey };
}

/**
 * Every action below re-reads the session itself. The settings page already
 * ran `requireSession()`, but a page check protects the page; it does not
 * protect the POST endpoint the action exposes.
 */

export async function updateNameAction(
  previousState: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  const session = await requireSession();
  const submittedName = readFormString(formData, "name");

  const parsed = updateNameSchema.safeParse({ name: submittedName });

  if (!parsed.success) {
    return keepFormState(previousState, {
      errors: toFieldErrors(parsed.error),
      message: CHECK_FIELDS,
      values: { name: submittedName },
    });
  }

  updateUserName(session.user.id, parsed.data.name);
  await touchSession(session.sessionId);

  // The name is shown in the navbar, which lives in the root layout. `refresh`
  // reruns the current route's dynamic work so the new name appears in the same
  // round trip.
  refresh();

  return {
    success: "Your name was updated.",
    values: { name: parsed.data.name },
    resetKey: randomUUID(),
  };
}

export async function updateEmailAction(
  previousState: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  const session = await requireSession();
  const submittedEmail = readFormString(formData, "email");

  const parsed = updateEmailSchema.safeParse({
    email: submittedEmail,
    currentPassword: readFormString(formData, "currentPassword"),
  });

  if (!parsed.success) {
    return keepFormState(previousState, {
      errors: toFieldErrors(parsed.error),
      message: CHECK_FIELDS,
      values: { email: submittedEmail },
    });
  }

  const limit = consumeReauthLimit(session.user.id);
  if (!limit.ok) {
    return keepFormState(previousState, {
      values: { email: parsed.data.email },
      message: `Too many attempts. Try again in ${formatRetryAfter(limit.retryAfterMs)}.`,
    });
  }

  const record = findUserById(session.user.id);
  if (!record) redirect("/login");

  const passwordMatches = await verifyPassword(
    parsed.data.currentPassword,
    record.password_hash,
  );

  if (!passwordMatches) {
    return keepFormState(previousState, {
      errors: { currentPassword: ["Current password is incorrect."] },
      message: CHECK_FIELDS,
      values: { email: parsed.data.email },
    });
  }

  if (record.email === parsed.data.email) {
    return {
      success: "That is already your email address. Nothing changed.",
      values: { email: parsed.data.email },
      resetKey: randomUUID(),
    };
  }

  try {
    updateUserEmail(session.user.id, parsed.data.email);
  } catch (error) {
    if (isUniqueEmailError(error)) {
      return keepFormState(previousState, {
        errors: {
          email: ["That email is already registered to another account."],
        },
        message: CHECK_FIELDS,
        values: { email: parsed.data.email },
      });
    }
    throw error;
  }

  await touchSession(session.sessionId);
  refresh();

  return {
    success: "Email updated. Use the new address the next time you sign in.",
    values: { email: parsed.data.email },
    resetKey: randomUUID(),
  };
}

export async function changePasswordAction(
  previousState: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  const session = await requireSession();

  const parsed = changePasswordSchema.safeParse({
    currentPassword: readFormString(formData, "currentPassword"),
    newPassword: readFormString(formData, "newPassword"),
    confirmPassword: readFormString(formData, "confirmPassword"),
  });

  if (!parsed.success) {
    return keepFormState(previousState, {
      errors: toFieldErrors(parsed.error),
      message: CHECK_FIELDS,
    });
  }

  const limit = consumeReauthLimit(session.user.id);
  if (!limit.ok) {
    return keepFormState(previousState, {
      message: `Too many attempts. Try again in ${formatRetryAfter(limit.retryAfterMs)}.`,
    });
  }

  const record = findUserById(session.user.id);
  if (!record) redirect("/login");

  const passwordMatches = await verifyPassword(
    parsed.data.currentPassword,
    record.password_hash,
  );

  if (!passwordMatches) {
    return keepFormState(previousState, {
      errors: { currentPassword: ["Current password is incorrect."] },
      message: CHECK_FIELDS,
    });
  }

  if (parsed.data.newPassword === parsed.data.currentPassword) {
    return keepFormState(previousState, {
      errors: {
        newPassword: ["Choose a password different from your current one."],
      },
      message: CHECK_FIELDS,
    });
  }

  // Hash first: the transaction below must contain only synchronous SQL.
  const passwordHash = await hashPassword(parsed.data.newPassword);

  updatePasswordAndRevokeOtherSessions({
    userId: session.user.id,
    passwordHash,
    currentSessionId: session.sessionId,
  });

  await touchSession(session.sessionId);
  refresh();

  return {
    success: "Password changed. Every other device was signed out.",
    resetKey: randomUUID(),
  };
}

/**
 * A plain `<form action>` submission: the result is not read, so an unexpected
 * failure throws to the dashboard error boundary. Nothing here is optimistic.
 */
export async function revokeOtherSessionsAction(): Promise<void> {
  const session = await requireSession();

  revokeOtherSessions(session.user.id, session.sessionId);
  await touchSession(session.sessionId);
  refresh();
}

export async function deleteAccountAction(
  previousState: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  const session = await requireSession();

  const parsed = deleteAccountSchema.safeParse({
    currentPassword: readFormString(formData, "currentPassword"),
    confirm: readFormString(formData, "confirm"),
  });

  if (!parsed.success) {
    return keepFormState(previousState, {
      errors: toFieldErrors(parsed.error),
      message: CHECK_FIELDS,
    });
  }

  const limit = consumeReauthLimit(session.user.id);
  if (!limit.ok) {
    return keepFormState(previousState, {
      message: `Too many attempts. Try again in ${formatRetryAfter(limit.retryAfterMs)}.`,
    });
  }

  const record = findUserById(session.user.id);
  if (!record) redirect("/login");

  const passwordMatches = await verifyPassword(
    parsed.data.currentPassword,
    record.password_hash,
  );

  if (!passwordMatches) {
    return keepFormState(previousState, {
      errors: { currentPassword: ["Current password is incorrect."] },
      message: CHECK_FIELDS,
    });
  }

  // Sessions and notes go with the user through ON DELETE CASCADE.
  deleteUser(session.user.id);
  await clearSessionCookie();

  // Deliberately no `refresh()` / `updateTag()`: they would schedule a render
  // of a route that calls `requireSession()` for a user who no longer exists.
  // Clearing the cookie and leaving for a public page is enough.
  redirect("/");
}
