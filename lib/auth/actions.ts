"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import {
  loginSchema,
  readFormString,
  registerSchema,
  toFieldErrors,
} from "@/lib/validation";
import type { AuthFormState } from "./form-state";
import { safeNextPath } from "./next-path";
import { dummyVerify, hashPassword, verifyPassword } from "./password";
import {
  buildSession,
  cleanupExpiredSessions,
  clearSessionCookie,
  createSession,
  deleteSessionByToken,
  getSessionTokenFromCookies,
  getUserAgent,
  setSessionCookie,
} from "./session";
import {
  createUserAndSession,
  findUserByEmail,
  isUniqueEmailError,
} from "./users";
import {
  consumeLoginLimits,
  consumeRegisterLimit,
  formatRetryAfter,
  getClientIp,
} from "./rate-limit";

const GENERIC_LOGIN_ERROR = "Invalid email or password.";
const CHECK_FIELDS = "Check the highlighted fields.";

export async function loginAction(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = loginSchema.safeParse({
    email: readFormString(formData, "email"),
    password: readFormString(formData, "password"),
  });
  const next = safeNextPath(formData.get("next"));

  if (!parsed.success) {
    return {
      errors: toFieldErrors(parsed.error),
      values: { email: readFormString(formData, "email") },
      message: CHECK_FIELDS,
    };
  }

  const { email, password } = parsed.data;

  const ip = await getClientIp();
  const limit = consumeLoginLimits(ip, email);

  if (!limit.ok) {
    return {
      values: { email },
      message: `Too many attempts. Try again in ${formatRetryAfter(limit.retryAfterMs)}.`,
    };
  }

  const user = findUserByEmail(email);

  if (!user) {
    // Same scrypt cost as a real verify, so timing does not reveal that the
    // address is unknown.
    await dummyVerify(password);
    return { values: { email }, message: GENERIC_LOGIN_ERROR };
  }

  const passwordMatches = await verifyPassword(password, user.password_hash);

  if (!passwordMatches) {
    return { values: { email }, message: GENERIC_LOGIN_ERROR };
  }

  // Rotate: a session that existed before login must not survive it.
  const previousToken = await getSessionTokenFromCookies();
  if (previousToken) {
    await deleteSessionByToken(previousToken);
  }

  await cleanupExpiredSessions();
  await createSession(user.id);
  redirect(next);
}

export async function registerAction(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const rawName = readFormString(formData, "name");
  const rawEmail = readFormString(formData, "email");

  const parsed = registerSchema.safeParse({
    name: rawName,
    email: rawEmail,
    password: readFormString(formData, "password"),
    confirmPassword: readFormString(formData, "confirmPassword"),
  });
  const values = { name: rawName, email: rawEmail };
  const next = safeNextPath(formData.get("next"));

  if (!parsed.success) {
    return {
      errors: toFieldErrors(parsed.error),
      values,
      message: CHECK_FIELDS,
    };
  }

  const { name, email, password } = parsed.data;

  const ip = await getClientIp();
  const limit = consumeRegisterLimit(ip);

  if (!limit.ok) {
    return {
      values,
      message: `Too many attempts. Try again in ${formatRetryAfter(limit.retryAfterMs)}.`,
    };
  }

  if (findUserByEmail(email)) {
    return {
      errors: {
        email: ["That email is already registered. Try signing in instead."],
      },
      values,
      message: CHECK_FIELDS,
    };
  }

  // All awaits happen before the transaction. `createUserAndSession` is
  // synchronous inside BEGIN/COMMIT on purpose.
  const passwordHash = await hashPassword(password);
  const userId = randomUUID();
  const session = buildSession();
  const userAgent = await getUserAgent();

  // If this browser already had a session (registering a second account in the
  // same tab), retire it instead of leaving an orphaned row behind.
  const previousToken = await getSessionTokenFromCookies();
  if (previousToken) {
    await deleteSessionByToken(previousToken);
  }

  try {
    createUserAndSession({
      userId,
      name,
      email,
      passwordHash,
      sessionId: session.sessionId,
      expiresAt: session.expiresAt,
      userAgent,
    });
  } catch (error) {
    if (isUniqueEmailError(error)) {
      return {
        errors: {
          email: ["That email is already registered. Try signing in instead."],
        },
        values,
        message: CHECK_FIELDS,
      };
    }
    throw error;
  }

  await setSessionCookie(session.token);
  redirect(next);
}

export async function logoutAction(): Promise<void> {
  const token = await getSessionTokenFromCookies();

  if (token) {
    await deleteSessionByToken(token);
  }

  await clearSessionCookie();
  redirect("/login");
}
