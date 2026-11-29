import type { Metadata } from "next";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth/dal";

export const metadata: Metadata = {
  title: "Settings",
  description: "Manage your settings.",
};

export default function Page() {
  return (
    <Suspense fallback={<p className="text-muted">Loading your settings…</p>}>
      <SettingsContent />
    </Suspense>
  );
}

async function SettingsContent() {
  const user = await requireUser();

  return (
    <div className="space-y-2">
      <h1 className="page-heading">Settings</h1>
      <p className="text-muted">
        Signed in as {user.name} ({user.email}).
      </p>
      <p className="text-sm text-muted">
        Profile, password, and session controls arrive in Phase 2.
      </p>
    </div>
  );
}
