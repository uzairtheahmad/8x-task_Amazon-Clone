"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { mergeGuestCartInto } from "@/lib/cart";
import { DemoSignInError, signInDemoUser } from "@/lib/demo-auth";
import { siteUrl } from "@/lib/env";
import { findGuestOrder, type Order } from "@/lib/orders";
import { safeNext } from "@/lib/safe-redirect";
import { createClient } from "@/lib/supabase/server";

export type FormState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
};

const email = z.string().trim().pipe(z.email("Enter a valid email address, like name@example.com."));
const password = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(72, "Use 72 characters or fewer.");

function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of error.issues) out[String(i.path[0])] ??= i.message;
  return out;
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { email: String(formData.get("email") ?? "") };
  const parsed = z
    .object({ email, password: z.string().min(1, "Enter your password.") })
    .safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { status: "error", message: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error), values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    const message =
      error.code === "email_not_confirmed"
        ? "Please confirm your email first. Check your inbox for the link we sent."
        : error.status === 429
          ? "Too many attempts. Please wait a minute and try again."
          : "That email and password don't match an account.";
    return { status: "error", message, values };
  }
  await mergeGuestCartInto(supabase);
  redirect(safeNext(formData.get("next")));
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { name: String(formData.get("name") ?? ""), email: String(formData.get("email") ?? "") };
  const parsed = z
    .object({
      name: z.string().trim().min(1, "Enter your name.").max(120, "Name is too long."),
      email,
      password,
    })
    .safeParse({ name: formData.get("name"), email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { status: "error", message: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error), values };

  const next = safeNext(formData.get("next"));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.name },
      emailRedirectTo: `${siteUrl()}/auth/confirm?next=${encodeURIComponent(next)}`,
    },
  });
  if (error) {
    console.error("[auth] sign-up failed:", error.code, error.message);
    if (error.code === "weak_password") {
      const msg = "Choose a stronger password: mix letters, numbers and symbols.";
      return { status: "error", message: msg, fieldErrors: { password: msg }, values };
    }
    if (error.code === "email_address_invalid" || error.code === "email_address_not_authorized") {
      const msg = "We can't send email to that address. Please use a different email.";
      return { status: "error", message: msg, fieldErrors: { email: msg }, values };
    }
    // Supabase's built-in mailer allows only a few emails an hour per project.
    const message =
      error.code === "over_email_send_rate_limit"
        ? "We can't send confirmation emails right now. Please try again later."
        : error.status === 429
          ? "Too many attempts. Please wait a minute and try again."
          : "We couldn't create your account. Please try again.";
    return { status: "error", message, values };
  }
  if (data.session) {
    // Email confirmation is off for this project: the customer is signed in.
    await mergeGuestCartInto(supabase);
    redirect(next);
  }
  return {
    status: "success",
    message: `We sent a confirmation link to ${parsed.data.email}. Open it to finish creating your account.`,
  };
}

export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { email: String(formData.get("email") ?? "") };
  const parsed = z.object({ email }).safeParse({ email: formData.get("email") });
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrors(parsed.error), values };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${siteUrl()}/auth/confirm?next=/account/reset-password`,
  });
  if (error) console.error("[auth] reset request failed:", error.code, error.message);
  // Same answer either way, so this form can't be used to discover accounts.
  return {
    status: "success",
    message: `If an account exists for ${parsed.data.email}, we've emailed a link to reset the password.`,
  };
}

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = z
    .object({ password, confirm: z.string() })
    .refine((v) => v.password === v.confirm, { message: "Passwords don't match.", path: ["confirm"] })
    .safeParse({ password: formData.get("password"), confirm: formData.get("confirm") });
  if (!parsed.success) return { status: "error", message: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) {
    return { status: "error", message: "Your reset link has expired. Request a new one." };
  }
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    const message =
      error.code === "same_password"
        ? "Choose a password you haven't used before."
        : error.code === "weak_password"
          ? "Choose a stronger password."
          : "We couldn't update your password. Please try again.";
    return { status: "error", message };
  }
  redirect("/account?notice=password-updated");
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function updateProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = z
    .object({ name: z.string().trim().min(1, "Enter your name.").max(120, "Name is too long.") })
    .safeParse({ name: formData.get("name") });
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { status: "error", message: "Please sign in again." };
  const { error } = await supabase.from("profiles").update({ full_name: parsed.data.name }).eq("id", userId);
  if (error) {
    console.error("[profile] update failed:", error.message);
    return { status: "error", message: "We couldn't save your name. Please try again." };
  }
  refresh();
  return { status: "success", message: "Saved." };
}

export type LookupState = FormState & { order?: Order; checkedAt?: string };

export async function lookupOrder(_prev: LookupState, formData: FormData): Promise<LookupState> {
  const values = { orderNumber: String(formData.get("orderNumber") ?? ""), email: String(formData.get("email") ?? "") };
  const parsed = z
    .object({
      orderNumber: z.string().trim().regex(/^SL-\d{6,}$/i, "Order numbers look like SL-100123."),
      email,
    })
    .safeParse(values);
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrors(parsed.error), values };
  try {
    const order = await findGuestOrder(parsed.data.orderNumber, parsed.data.email);
    if (!order) {
      return { status: "error", message: "We couldn't find an order with that number and email. Check both and try again.", values };
    }
    return { status: "success", order, values, checkedAt: new Date().toISOString() };
  } catch {
    return { status: "error", message: "Order lookup is unavailable right now. Please try again later.", values };
  }
}

/** One-click sign-in to the shared demo account or a throwaway guest account (testing only). */
export async function demoSignIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const kind = formData.get("kind") === "guest" ? "guest" : "demo";
  const supabase = await createClient();
  try {
    await signInDemoUser(supabase, kind);
  } catch (e) {
    if (!(e instanceof DemoSignInError)) console.error("[auth] demo sign-in failed:", e);
    return { status: "error", message: "Test sign-in isn't available right now. Please try again, or sign in with an account." };
  }
  await mergeGuestCartInto(supabase);
  redirect(safeNext(formData.get("next")));
}
