import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthCard } from "@/components/account/auth-card";
import { DemoSignInOptions, SignUpForm } from "@/components/account/auth-forms";
import { getUser } from "@/lib/auth";
import { demoSignInEnabled } from "@/lib/demo-auth";
import { safeNext } from "@/lib/safe-redirect";

export const metadata: Metadata = { title: "Create an account" };

export default function SignUpPage({ searchParams }: PageProps<"/account/sign-up">) {
  return (
    <Suspense fallback={<AuthCard title="Create an account"><div className="h-72 animate-pulse rounded-xl bg-surface" /></AuthCard>}>
      <SignUp searchParams={searchParams} />
    </Suspense>
  );
}

async function SignUp({ searchParams }: { searchParams: PageProps<"/account/sign-up">["searchParams"] }) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : null);
  if (await getUser()) redirect(next);
  return (
    <AuthCard
      title="Create an account"
      intro="Track orders, see your order history and keep your cart across devices."
      footer={
        <>
          Already have an account?{" "}
          <Link href={`/account/sign-in${next !== "/account" ? `?next=${encodeURIComponent(next)}` : ""}`} className="link">
            Sign in
          </Link>
        </>
      }
    >
      <SignUpForm next={next} />
      <p className="mt-4 text-xs text-muted">
        We&apos;ll email you a link to confirm your address before you can sign in. Shoplane is a demo store, so these emails go
        through a free email service that can only send a few messages an hour.
        {demoSignInEnabled() && " If you just want to try checkout, the demo sign-in below needs no email."}
      </p>
      {demoSignInEnabled() && (
        <div className="mt-6">
          <DemoSignInOptions next={next} />
        </div>
      )}
    </AuthCard>
  );
}
