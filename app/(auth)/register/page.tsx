import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthFormSkeleton } from "@/components/auth/AuthFormSkeleton";
import { safeNextPath } from "@/lib/auth/next-path";
import RegisterForm from "./RegisterForm";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create an account to keep your notes in one place.",
};

type RegisterPageProps = {
  searchParams: Promise<{ next?: string | string[] }>;
};

export default function RegisterPage({ searchParams }: RegisterPageProps) {
  return (
    <div>
      <h1 className="text-2xl font-bold text-foreground">Create your account</h1>
      <p className="mt-1 text-sm text-muted">
        Your notes are private to your account.
      </p>

      <Suspense fallback={<AuthFormSkeleton />}>
        <RegisterFormWithParams searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function RegisterFormWithParams({ searchParams }: RegisterPageProps) {
  const params = await searchParams;
  const rawNext = Array.isArray(params.next) ? params.next[0] : params.next;

  return <RegisterForm next={safeNextPath(rawNext)} />;
}
