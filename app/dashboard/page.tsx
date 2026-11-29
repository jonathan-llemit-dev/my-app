import type { Metadata } from "next";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth/dal";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Your dashboard overview.",
};

export default function Dashboard() {
  return (
    <Suspense fallback={<p className="text-muted">Loading your dashboard…</p>}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  const user = await requireUser();

  return (
    <div className="space-y-2">
      <h1 className="page-heading">Dashboard</h1>
      <p className="text-muted">Hello, {user.name}!</p>
      <p className="text-sm text-muted">Signed in as {user.email}.</p>
    </div>
  );
}
