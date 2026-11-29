import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionCookie } from "@/lib/auth/token";

/**
 * Optimistic gate. It only verifies the cookie signature; it never opens the
 * database. A signature-valid cookie whose session row was revoked still gets
 * through here and is stopped by `requireUser()` in the page/action.
 *
 * Auth pages are intentionally not redirected away from: that is where a
 * signed-but-revoked cookie would cause a redirect loop.
 */
export default function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const isDashboard =
    pathname === "/dashboard" || pathname.startsWith("/dashboard/");

  if (!isDashboard) {
    return NextResponse.next();
  }

  const raw = request.cookies.get(SESSION_COOKIE)?.value;

  if (verifySessionCookie(raw)) {
    return NextResponse.next();
  }

  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", `${pathname}${search}`);

  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/dashboard/:path*"],
};
