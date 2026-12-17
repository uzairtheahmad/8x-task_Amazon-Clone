import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthCard } from "@/components/account/auth-card";
import { DemoSignInOptions, SignInForm } from "@/components/account/auth-forms";
import { Notice } from "@/components/ui/notice";
import { getUser } from "@/lib/auth";
import { demoSignInEnabled } from "@/lib/demo-auth";
import { safeNext } from "@/lib/safe-redirect";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage({ searchParams }: PageProps<"/account/sign-in">) {
  return (
    <Suspense fallback={<AuthCard title="Sign in"><div className="h-64 animate-pulse rounded-xl bg-surface" /></AuthCard>}>
      <SignIn searchParams={searchParams} />
    </Suspense>
  );
}

async function SignIn({ searchParams }: { searchParams: PageProps<"/account/sign-in">["searchParams"] }) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : null);
  if (await getUser()) redirect(next);
  const demo = demoSignInEnabled();
  return (
    <AuthCard
      title="Sign in"
      intro="Sign in to see your orders and keep your cart on every device."
      footer={
        <>
          New to Shoplane?{" "}
          <Link href={`/account/sign-up${next !== "/account" ? `?next=${encodeURIComponent(next)}` : ""}`} className="link">
            Create an account
          </Link>
        </>
      }
    >
      {sp.notice === "link-expired" && (
        <div className="mb-4">
          <Notice tone="error" title="That link has expired or was already used">
            Sign in below, or <Link href="/account/forgot-password">request a new password reset link</Link>.
          </Notice>
        </div>
      )}
      {next.startsWith("/checkout") && (
        <div className="mb-4">
          <Notice tone="info" title="Sign in to place your order">
            Your cart is saved and will be waiting after you sign in.
            {demo && " Just testing? Use the one-click demo sign-in below."}
          </Notice>
        </div>
      )}
      <SignInForm next={next} />
      {demo && (
        <div className="mt-6">
          <DemoSignInOptions next={next} />
        </div>
      )}
    </AuthCard>
  );
}
