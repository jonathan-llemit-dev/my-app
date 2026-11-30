import { z } from "zod";

/**
 * Shared schemas. They are used by Server Actions now and by Route Handlers in
 * Phase 4, so the same rules apply to both transports.
 *
 * Password rules deliberately do NOT trim: spaces are valid password
 * characters. Email and name are trimmed and email is lower-cased so the
 * `COLLATE NOCASE UNIQUE` index and the lookup agree.
 */

const emailSchema = z
  .string({ error: "Enter your email address." })
  .trim()
  .toLowerCase()
  .max(254, { error: "Email must be at most 254 characters." })
  .pipe(z.email({ error: "Enter a valid email address." }));

const nameSchema = z
  .string({ error: "Enter your name." })
  .trim()
  .min(2, { error: "Name must be at least 2 characters." })
  .max(80, { error: "Name must be at most 80 characters." });

const passwordSchema = z
  .string({ error: "Enter a password." })
  .min(8, { error: "Use at least 8 characters." })
  .max(128, { error: "Use at most 128 characters." })
  .regex(/[A-Za-z]/, { error: "Include at least one letter." })
  .regex(/[0-9]/, { error: "Include at least one number." });

const loginPasswordSchema = z
  .string({ error: "Enter your password." })
  .min(1, { error: "Enter your password." })
  .max(128, { error: "Password is too long." });

export const registerSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string({ error: "Confirm your password." }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    error: "Passwords do not match.",
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: loginPasswordSchema,
});

/**
 * Settings schemas. The rule they encode: a name is cosmetic, but email,
 * password, and deletion change *who can sign in*, so each one asks for the
 * current password again. Re-authentication is a server check, not a UI step.
 */
export const updateNameSchema = z.object({
  name: nameSchema,
});

export const updateEmailSchema = z.object({
  email: emailSchema,
  currentPassword: loginPasswordSchema,
});

export const changePasswordSchema = z
  .object({
    currentPassword: loginPasswordSchema,
    newPassword: passwordSchema,
    confirmPassword: z.string({ error: "Confirm your new password." }),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    error: "Passwords do not match.",
  });

export const deleteAccountSchema = z.object({
  currentPassword: loginPasswordSchema,
  confirm: z
    .string({ error: "Type DELETE to confirm." })
    .trim()
    .refine((value) => value === "DELETE", {
      error: 'Type DELETE in capitals to confirm.',
    }),
});

/**
 * Notes. The database CHECK constraints say the same thing; validating here
 * turns a constraint error into a field message instead of a 500.
 *
 * The body is not trimmed: leading indentation and blank lines are content.
 */
const noteTitleSchema = z
  .string({ error: "Enter a title." })
  .trim()
  .min(1, { error: "Enter a title." })
  .max(120, { error: "Title must be at most 120 characters." });

const noteBodySchema = z
  .string({ error: "Enter the note body." })
  .max(5000, { error: "Body must be at most 5000 characters." });

export const noteStatusSchema = z.enum(["draft", "published"], {
  error: "Choose draft or published.",
});

export const noteFormSchema = z.object({
  title: noteTitleSchema,
  body: noteBodySchema,
  status: noteStatusSchema,
});

/** Ids are `crypto.randomUUID()`. A malformed one simply cannot match a row. */
export const noteIdSchema = z.uuid({ error: "That note id is not valid." });

export type FieldErrors = Record<string, string[] | undefined>;

export function toFieldErrors(error: z.ZodError): FieldErrors {
  const fieldErrors: FieldErrors = {};

  for (const issue of error.issues) {
    const key =
      issue.path.length > 0 ? String(issue.path[0]) : "_form";

    fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
  }

  return fieldErrors;
}

/** Read a form field as a string. File and missing values become "". */
export function readFormString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}
