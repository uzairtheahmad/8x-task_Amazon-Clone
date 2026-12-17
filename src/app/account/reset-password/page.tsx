import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthCard } from "@/components/account/auth-card";
import { ResetPasswordForm } from "@/components/account/auth-forms";
import { Notice } from "@/components/ui/notice";
import { getUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

export default function ResetPasswordPage() {
  return (
    <AuthCard title="Choose a new password">
      <Suspense fallback={<div className="h-48 animate-pulse rounded-xl bg-surface" />}>
        <Reset />
      </Suspense>
    </AuthCard>
  );
}

async function Reset() {
  // The emailed link signs the customer in via /auth/confirm before landing here.
  if (!(await getUser())) {
    return (
      <Notice tone="error" title="Your reset link has expired">
        <Link href="/account/forgot-password">Request a new link</Link> to reset your password.
      </Notice>
    );
  }
  return <ResetPasswordForm />;
}
