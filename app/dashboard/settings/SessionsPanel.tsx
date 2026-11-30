import { SubmitButton } from "@/components/auth/SubmitButton";
import type { SessionSummary } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/format";
import { revokeOtherSessionsAction } from "./actions";

/**
 * Server-rendered list plus one form. The list is a DTO: dates, a capped user
 * agent, and a boolean. No token, no session id, no user id.
 *
 * The user agent is attacker-controlled text (it comes from the request), so
 * it renders as a React child — escaped — and is truncated for layout.
 */
export default function SessionsPanel({
  sessions,
}: {
  sessions: SessionSummary[];
}) {
  const otherCount = sessions.filter((session) => !session.isCurrent).length;

  return (
    <div className="space-y-5">
      <ul className="divide-y divide-border rounded-lg border border-border">
        {sessions.map((session, index) => (
          <li
            key={`${session.createdAt}-${index}`}
            className="flex flex-col gap-1 p-4"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-foreground">
                {describeSession(session.userAgent)}
              </span>
              {session.isCurrent ? (
                <span className="rounded-full bg-success/10 px-2 py-0.5 text-xs font-medium text-success">
                  This device
                </span>
              ) : null}
            </div>

            <p className="break-all text-xs text-muted">
              {session.userAgent ?? "No user agent recorded"}
            </p>

            <dl className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
              <div className="flex gap-1">
                <dt>Signed in</dt>
                <dd>
                  <time dateTime={new Date(session.createdAt).toISOString()}>
                    {formatDateTime(session.createdAt)}
                  </time>
                </dd>
              </div>
              <div className="flex gap-1">
                <dt>Last seen</dt>
                <dd>
                  {session.lastSeenAt ? (
                    <time
                      dateTime={new Date(session.lastSeenAt).toISOString()}
                    >
                      {formatDateTime(session.lastSeenAt)}
                    </time>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>

      {otherCount > 0 ? (
        <form action={revokeOtherSessionsAction}>
          <SubmitButton
            label={`Sign out ${otherCount === 1 ? "1 other device" : `${otherCount} other devices`}`}
            pendingLabel="Signing out…"
            tone="danger"
          />
        </form>
      ) : (
        <p className="text-sm text-muted">
          This is the only active session. Signing in somewhere else adds a
          device here.
        </p>
      )}
    </div>
  );
}

/**
 * A tiny label from the raw user agent. It is cosmetic; the full string is
 * still shown below it.
 */
function describeSession(userAgent: string | null): string {
  if (!userAgent) return "Unknown device";

  if (/edg\//i.test(userAgent)) return "Microsoft Edge";
  if (/chrome\//i.test(userAgent) && !/chromium/i.test(userAgent)) {
    return "Chrome";
  }
  if (/firefox\//i.test(userAgent)) return "Firefox";
  if (/safari\//i.test(userAgent)) return "Safari";
  if (/curl\//i.test(userAgent)) return "curl";

  return "Browser";
}
