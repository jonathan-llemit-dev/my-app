"use server";

import { cookies } from "next/headers";
import { refresh } from "next/cache";

// Cookies can only be written in a Server Action or a Route Handler — never
// during a render. This is the smallest possible "log in", just enough to give
// each browser its own identity so the private-cache panel has something to key on.
//
// Note what is NOT here: `revalidatePath`. Nothing cached became wrong — the
// shared panels still show the same data and should keep their cache entries.
// Only the request-time parts of this route need to run again, which is exactly
// what `refresh()` is for. Using `revalidatePath` here would throw away every
// cached entry the route uses, and all three panels would recompute for nothing.
export async function startSession() {
  const store = await cookies();

  // `set` overwrites the single value. There is no session table in this app, so
  // "starting a new session" means the old id is simply gone, not archived.
  store.set("session-id", crypto.randomUUID().slice(0, 8), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60,
  });

  refresh();
}

export async function clearSession() {
  const store = await cookies();
  store.delete("session-id");
  refresh();
}
