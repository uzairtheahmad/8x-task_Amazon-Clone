"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  requestPasswordReset,
  signIn,
  signUp,
  updatePassword,
  updateProfile,
  type FormState,
} from "@/app/account/actions";
import { Field, TextInput } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { useFocusFirstError } from "@/hooks/use-focus-first-error";

const initial: FormState = { status: "idle" };

function FormMessage({ state }: { state: FormState }) {
  if (!state.message) return null;
  return <Notice tone={state.status === "success" ? "success" : "error"} title={state.message} live />;
}

export function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signIn, initial);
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
  const [state, action, pending] = useActionState(signUp, initial);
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
