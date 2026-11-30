"use server";

import { randomUUID } from "node:crypto";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/dal";
import {
  consumeWriteLimit,
  formatRetryAfter,
} from "@/lib/auth/rate-limit";
import { touchSession } from "@/lib/auth/session";
import {
  noteFormSchema,
  noteIdSchema,
  noteStatusSchema,
  readFormString,
  toFieldErrors,
} from "@/lib/validation";
import { notesTag } from "./data";
import type { NoteFormState } from "./form-state";
import {
  deleteNote,
  insertNote,
  setNoteStatus,
  updateNote,
} from "./mutations";
import type { NoteActionResult, NoteStatus } from "./types";

const CHECK_FIELDS = "Check the highlighted fields.";

function readStatus(value: string): NoteStatus {
  return value === "published" ? "published" : "draft";
}

function tooManyChanges(retryAfterMs: number): string {
  return `Too many changes. Try again in ${formatRetryAfter(retryAfterMs)}.`;
}

/**
 * The mutation order everywhere below:
 *   authorize -> validate -> rate limit -> write -> touch -> updateTag -> redirect
 *
 * `updateTag` is before `redirect` on purpose. `redirect` throws, so anything
 * after it never runs; the tag must already be expired before the browser
 * navigates to the page that reads it.
 */

export async function createNoteAction(
  _previousState: NoteFormState,
  formData: FormData,
): Promise<NoteFormState> {
  const session = await requireSession();

  const submitted = {
    title: readFormString(formData, "title"),
    body: readFormString(formData, "body"),
    status: readFormString(formData, "status"),
  };

  const values = {
    title: submitted.title,
    body: submitted.body,
    status: readStatus(submitted.status),
  };
  const parsed = noteFormSchema.safeParse(submitted);

  if (!parsed.success) {
    return {
      errors: toFieldErrors(parsed.error),
      message: CHECK_FIELDS,
      values,
    };
  }

  const limit = consumeWriteLimit(session.user.id);
  if (!limit.ok) {
    return { message: tooManyChanges(limit.retryAfterMs), values };
  }

  const id = randomUUID();

  insertNote({
    id,
    userId: session.user.id,
    title: parsed.data.title,
    body: parsed.data.body,
    status: parsed.data.status,
    now: Date.now(),
  });

  // Expire the tag before anything that could throw: the redirect must never
  // race a stale list.
  updateTag(notesTag(session.user.id));
  await touchSession(session.sessionId);
  redirect(`/dashboard/notes/${id}`);
}

export async function updateNoteAction(
  _previousState: NoteFormState,
  formData: FormData,
): Promise<NoteFormState> {
  const session = await requireSession();

  const submitted = {
    title: readFormString(formData, "title"),
    body: readFormString(formData, "body"),
    status: readFormString(formData, "status"),
  };

  const values = {
    title: submitted.title,
    body: submitted.body,
    status: readStatus(submitted.status),
  };
  const parsed = noteFormSchema.safeParse(submitted);
  const parsedId = noteIdSchema.safeParse(readFormString(formData, "id"));

  if (!parsed.success) {
    return {
      errors: toFieldErrors(parsed.error),
      message: CHECK_FIELDS,
      values,
    };
  }

  if (!parsedId.success) {
    return { message: "That note no longer exists.", values };
  }

  const limit = consumeWriteLimit(session.user.id);
  if (!limit.ok) {
    return { message: tooManyChanges(limit.retryAfterMs), values };
  }

  const changes = updateNote({
    id: parsedId.data,
    userId: session.user.id,
    title: parsed.data.title,
    body: parsed.data.body,
    status: parsed.data.status,
    now: Date.now(),
  });

  if (changes === 0) {
    // Same message for "deleted" and "belongs to someone else": confirming that
    // another user's row exists is itself a leak.
    return {
      message: "That note no longer exists. It may have been deleted.",
      values,
    };
  }

  updateTag(notesTag(session.user.id));
  await touchSession(session.sessionId);
  redirect(`/dashboard/notes/${parsedId.data}`);
}

/**
 * These two are called from a Client Component inside `startTransition`, not
 * from a `<form>`. They always resolve with a result: throwing would skip the
 * optimistic rollback and land the user on the error boundary.
 */
export async function deleteNoteAction(
  id: string,
): Promise<NoteActionResult> {
  const session = await requireSession();
  const parsedId = noteIdSchema.safeParse(id);

  if (!parsedId.success) {
    return { ok: false, message: "That note no longer exists." };
  }

  const limit = consumeWriteLimit(session.user.id);
  if (!limit.ok) {
    return { ok: false, message: tooManyChanges(limit.retryAfterMs) };
  }

  const changes = deleteNote({ id: parsedId.data, userId: session.user.id });

  if (changes === 0) {
    return { ok: false, message: "That note no longer exists." };
  }

  updateTag(notesTag(session.user.id));
  await touchSession(session.sessionId);
  return { ok: true };
}

export async function toggleNoteStatusAction(
  id: string,
  status: NoteStatus,
): Promise<NoteActionResult> {
  const session = await requireSession();
  const parsedId = noteIdSchema.safeParse(id);
  const parsedStatus = noteStatusSchema.safeParse(status);

  if (!parsedId.success || !parsedStatus.success) {
    return { ok: false, message: "That note is no longer available." };
  }

  const limit = consumeWriteLimit(session.user.id);
  if (!limit.ok) {
    return { ok: false, message: tooManyChanges(limit.retryAfterMs) };
  }

  const changes = setNoteStatus({
    id: parsedId.data,
    userId: session.user.id,
    status: parsedStatus.data,
    now: Date.now(),
  });

  if (changes === 0) {
    return { ok: false, message: "That note is no longer available." };
  }

  updateTag(notesTag(session.user.id));
  await touchSession(session.sessionId);
  return { ok: true };
}
