"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  demoSignIn,
  requestPasswordReset,
  signIn,
  signUp,
  updatePassword,
  updateProfile,
  type FormState,
} from "@/app/account/actions";
import { Field, TextInput } from "@/components/ui/field";
import { PackageIcon, UserIcon } from "@/components/icons";
import { Notice } from "@/components/ui/notice";
import { useFocusFirstError } from "@/hooks/use-focus-first-error";

const initial: FormState = { status: "idle" };

function FormMessage({ state }: { state: FormState }) {
  if (!state.message) return null;
  return (
    <Notice tone={state.status === "success" ? "success" : "error"} title={state.message} live>
      {state.detail}
    </Notice>
  );
}

/**
 * If the request itself fails (offline, server unreachable), stay on the form with
 * a clear message and the non-sensitive fields kept, instead of an error page.
 */
function withNetworkFallback(fn: (prev: FormState, formData: FormData) => Promise<FormState>) {
  return async (prev: FormState, formData: FormData): Promise<FormState> => {
    try {
      return await fn(prev, formData);
    } catch (e) {
      if (!(e instanceof TypeError)) throw e; // redirects and real errors carry on as usual
      const values: Record<string, string> = {};
      for (const key of ["name", "email"]) {
        const v = formData.get(key);
        if (typeof v === "string") values[key] = v;
      }
      return { status: "error", message: "We couldn't reach Shoplane. Check your connection and try again.", values };
    }
  };
}

const signInAction = withNetworkFallback(signIn);
const signUpAction = withNetworkFallback(signUp);
const demoSignInAction = withNetworkFallback(demoSignIn);

export function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signInAction, initial);
  const formRef = useFocusFirstError(state);
  return (
    <form ref={formRef} action={action} noValidate className="space-y-4">
      <FormMessage state={state} />
      <input type="hidden" name="next" value={next} />
      <Field id="email" label="Email" error={state.fieldErrors?.email}>
        <TextInput id="email" type="email" autoComplete="email" required defaultValue={state.values?.email} error={state.fieldErrors?.email} />
      </Field>
      <Field id="password" label="Password" error={state.fieldErrors?.password}>
        <TextInput id="password" type="password" autoComplete="current-password" required error={state.fieldErrors?.password} />
      </Field>
      <div className="text-right text-sm">
        <Link href="/account/forgot-password" className="link">
          Forgot your password?
        </Link>
      </div>
      <button type="submit" className="btn-primary w-full" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

export function SignUpForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signUpAction, initial);
  const formRef = useFocusFirstError(state);
  if (state.status === "success") return <FormMessage state={state} />;
  return (
    <form ref={formRef} action={action} noValidate className="space-y-4">
      <FormMessage state={state} />
      <input type="hidden" name="next" value={next} />
      <Field id="name" label="Full name" error={state.fieldErrors?.name}>
        <TextInput id="name" autoComplete="name" required defaultValue={state.values?.name} error={state.fieldErrors?.name} />
      </Field>
      <Field id="email" label="Email" error={state.fieldErrors?.email}>
        <TextInput id="email" type="email" autoComplete="email" required defaultValue={state.values?.email} error={state.fieldErrors?.email} />
      </Field>
      <Field id="password" label="Password" error={state.fieldErrors?.password} hint="At least 8 characters.">
        <TextInput id="password" type="password" autoComplete="new-password" required minLength={8} error={state.fieldErrors?.password} hint="At least 8 characters." />
      </Field>
      <button type="submit" className="btn-primary w-full" disabled={pending}>
        {pending ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, initial);
  const formRef = useFocusFirstError(state);
  if (state.status === "success") return <FormMessage state={state} />;
  return (
    <form ref={formRef} action={action} noValidate className="space-y-4">
      <FormMessage state={state} />
      <Field id="email" label="Email" error={state.fieldErrors?.email}>
        <TextInput id="email" type="email" autoComplete="email" required defaultValue={state.values?.email} error={state.fieldErrors?.email} />
      </Field>
      <button type="submit" className="btn-primary w-full" disabled={pending}>
        {pending ? "Sending…" : "Email me a reset link"}
      </button>
    </form>
  );
}

export function ResetPasswordForm() {
  const [state, action, pending] = useActionState(updatePassword, initial);
  const formRef = useFocusFirstError(state);
  return (
    <form ref={formRef} action={action} noValidate className="space-y-4">
      <FormMessage state={state} />
      <Field id="password" label="New password" error={state.fieldErrors?.password} hint="At least 8 characters.">
        <TextInput id="password" type="password" autoComplete="new-password" required minLength={8} error={state.fieldErrors?.password} hint="At least 8 characters." />
      </Field>
      <Field id="confirm" label="Confirm new password" error={state.fieldErrors?.confirm}>
        <TextInput id="confirm" type="password" autoComplete="new-password" required error={state.fieldErrors?.confirm} />
      </Field>
      <button type="submit" className="btn-primary w-full" disabled={pending}>
        {pending ? "Saving…" : "Save new password"}
      </button>
    </form>
  );
}

export function ProfileForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState(updateProfile, initial);
  const formRef = useFocusFirstError(state);
  return (
    <form ref={formRef} action={action} noValidate className="flex flex-wrap items-end gap-3">
      <div className="min-w-56 flex-1">
        <Field id="name" label="Name" error={state.fieldErrors?.name}>
          <TextInput id="name" autoComplete="name" defaultValue={name} required error={state.fieldErrors?.name} />
        </Field>
      </div>
      <button type="submit" className="btn-secondary" disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </button>
      <p aria-live="polite" className="w-full text-sm font-semibold">
        {state.status === "success" && <span className="text-save">{state.message}</span>}
        {state.status === "error" && state.message && <span className="text-danger">{state.message}</span>}
      </p>
    </form>
  );
}

/**
 * One-click test sign-in (shown only when demo sign-in is enabled). Each button
 * submits the same form with a different `kind`.
 */
export function DemoSignInOptions({ next }: { next: string }) {
  const [state, action, pending] = useActionState(demoSignInAction, initial);
  const [kind, setKind] = useState<"demo" | "guest">("demo");
  const formRef = useFocusFirstError(state);
  const destination = next.startsWith("/checkout") ? "checkout" : next.startsWith("/account") ? "your account" : "where you were";
  return (
    <form
      ref={formRef}
      action={action}
      className="space-y-3"
      aria-labelledby="demo-signin-heading"
      aria-describedby="demo-signin-help"
      aria-busy={pending}
    >
      <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-wide text-muted">
        <span className="h-px flex-1 bg-line" />
        <span id="demo-signin-heading">Just testing? Demo sign-in</span>
        <span className="h-px flex-1 bg-line" />
      </div>
      <FormMessage state={state} />
      <input type="hidden" name="next" value={next} />
      <div className="grid gap-2 sm:grid-cols-2">
        <button type="submit" name="kind" value="demo" className="btn-secondary w-full" disabled={pending} onClick={() => setKind("demo")}>
          <PackageIcon size={18} />
          {pending && kind === "demo" ? "Signing in…" : "Use demo account"}
        </button>
        <button type="submit" name="kind" value="guest" className="btn-secondary w-full" disabled={pending} onClick={() => setKind("guest")}>
          <UserIcon size={18} />
          {pending && kind === "guest" ? "Signing in…" : "Sign in as guest"}
        </button>
      </div>
      <p id="demo-signin-help" className="text-xs text-muted">
        <span className="mr-1.5 inline-flex rounded-full bg-[#fffaeb] px-2 py-0.5 font-bold text-[#b54708]">Demo only</span>
        No email or password needed, and your cart comes with you. The demo account is shared by everyone testing the store and
        has sample orders to track; guest sign-in creates a fresh, private test account. Use made-up details at checkout.
      </p>
      <p className="sr-only" role="status">
        {pending ? `Signing you in to the ${kind === "demo" ? "demo account" : "guest account"}, then taking you to ${destination}.` : ""}
      </p>
    </form>
  );
}
