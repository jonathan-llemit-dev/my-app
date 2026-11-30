import type { Metadata } from "next";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth/dal";
import { listSessionsForUser } from "@/lib/auth/session";
import DeleteAccountForm from "./DeleteAccountForm";
import EmailForm from "./EmailForm";
import NameForm from "./NameForm";
import PasswordForm from "./PasswordForm";
import Section from "./Section";
import SessionsPanel from "./SessionsPanel";

export const metadata: Metadata = {
  title: "Settings",
  description: "Manage your profile, password, sessions, and account.",
};

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="page-heading">Settings</h1>
        <p className="mt-1 text-muted">
          Your profile, password, active sessions, and account deletion.
        </p>
      </header>

      <Suspense fallback={<SettingsSkeleton />}>
        <SettingsContent />
      </Suspense>
    </div>
  );
}

async function SettingsContent() {
  const session = await requireSession();
  const sessions = listSessionsForUser(
    session.user.id,
    session.sessionId,
  );

  return (
    <div className="space-y-6">
      <Section
        id="profile"
        title="Profile"
        description="The name is cosmetic. The email is how you sign in, so it asks for your password."
      >
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-foreground">Name</h3>
          <NameForm name={session.user.name} />
        </div>

        <div className="space-y-3 border-t border-border pt-5">
          <h3 className="text-sm font-semibold text-foreground">Email</h3>
          <EmailForm email={session.user.email} />
        </div>
      </Section>

      <Section
        id="password"
        title="Password"
        description="Changing it signs out every other device. This one stays signed in."
      >
        <PasswordForm />
      </Section>

      <Section
        id="sessions"
        title="Active sessions"
        description="Every browser holding a valid session for this account."
      >
        <SessionsPanel sessions={sessions} />
      </Section>

      <Section
        id="danger"
        title="Delete account"
        description="Removes your account, every session, and every note."
        tone="danger"
      >
        <DeleteAccountForm email={session.user.email} />
      </Section>
    </div>
  );
}

function SettingsSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="space-y-6">
      <span className="sr-only">Loading your settings…</span>

      {[0, 1, 2, 3].map((card) => (
        <div
          key={card}
          className="animate-pulse rounded-xl border border-border bg-card p-6"
        >
          <div className="h-5 w-40 rounded bg-border" />
          <div className="mt-3 h-4 w-full max-w-md rounded bg-border" />
          <div className="mt-6 h-10 w-full rounded bg-border" />
          <div className="mt-3 h-10 w-full rounded bg-border" />
          <div className="mt-4 h-9 w-32 rounded bg-border" />
        </div>
      ))}
    </div>
  );
}
