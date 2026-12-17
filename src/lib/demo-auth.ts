import "server-only";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/types";
import { ensureDemoOrders } from "@/lib/demo-orders";

/**
 * One-click test sign-in, so nobody needs a real account or inbox to try the store.
 *
 *  - "demo": a shared demo account that comes with sample orders at different
 *    delivery stages, so order tracking can be explored straight away.
 *  - "guest": a fresh, throwaway account for this browser only.
 *
 * Both are real Supabase users (so RLS, carts and order history work exactly as
 * for customers), created with the secret key and signed in without email or
 * password: the server issues a one-time magic-link token and redeems it at once.
 *
 * On by default in development. In production it is off unless DEMO_SIGN_IN=true.
 */
export function demoSignInEnabled(): boolean {
  const flag = process.env.DEMO_SIGN_IN?.trim().toLowerCase();
  if (flag === "true") return true;
  if (flag === "false") return false;
  return process.env.NODE_ENV !== "production";
}

export type DemoKind = "demo" | "guest";

export const DEMO_EMAIL = "shoplane.demo@example.com";
const GUEST_DOMAIN = "guest.example.com";

export function isGuestEmail(email: string | null | undefined): boolean {
  return !!email && email.toLowerCase().endsWith(`@${GUEST_DOMAIN}`);
}

export function isTestAccountEmail(email: string | null | undefined): boolean {
  return isGuestEmail(email) || email?.toLowerCase() === DEMO_EMAIL;
}

export class DemoSignInError extends Error {}
/** Too many new accounts recently: guest sign-in pauses, the shared demo account still works. */
export class GuestLimitError extends DemoSignInError {}

/**
 * Abuse guard for guest sign-in, which creates a real user per click. Caps how
 * many accounts the whole store may gain per hour. Real sign-ups are limited far
 * more tightly by the email provider, so in practice this counts guests.
 */
const GUEST_ACCOUNTS_PER_HOUR = 60;

async function guestQuotaAvailable(admin: ReturnType<typeof createAdminClient>): Promise<boolean> {
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count, error } = await admin.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", since);
  if (error) {
    console.error("[demo-auth] guest quota check failed:", error.message);
    return false; // fail closed: the demo account is still available
  }
  return (count ?? 0) < GUEST_ACCOUNTS_PER_HOUR;
}

/** Sign the browser behind `supabase` in as the demo or a new guest account. */
export async function signInDemoUser(supabase: SupabaseClient<Database>, kind: DemoKind): Promise<void> {
  if (!demoSignInEnabled()) throw new DemoSignInError("Demo sign-in is turned off");
  const admin = createAdminClient();
  if (kind === "guest" && !(await guestQuotaAvailable(admin))) {
    throw new GuestLimitError("Guest sign-in limit reached");
  }

  const email = kind === "demo" ? DEMO_EMAIL : `guest.${randomUUID().slice(0, 12)}@${GUEST_DOMAIN}`;
  const fullName = kind === "demo" ? "Demo Shopper" : "Guest Shopper";

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: { full_name: fullName, demo_account: kind },
  });
  // The shared demo account already exists after its first use; that's expected.
  if (createError && createError.code !== "email_exists") {
    console.error("[demo-auth] create user failed:", createError.code, createError.message);
    throw new DemoSignInError("Could not create the test account");
  }

  const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (linkError || !link?.properties?.hashed_token) {
    console.error("[demo-auth] generate link failed:", linkError?.code, linkError?.message);
    throw new DemoSignInError("Could not sign in to the test account");
  }

  const { data: session, error: verifyError } = await supabase.auth.verifyOtp({
    type: "email",
    token_hash: link.properties.hashed_token,
  });
  if (verifyError || !session.user) {
    console.error("[demo-auth] verify failed:", verifyError?.code, verifyError?.message);
    throw new DemoSignInError("Could not sign in to the test account");
  }

  if (kind === "demo") {
    const userId = created?.user?.id ?? session.user.id;
    try {
      await ensureDemoOrders(userId, email, fullName);
    } catch (e) {
      // Sign-in still worked; the account just has no sample orders yet.
      console.error("[demo-auth] sample orders failed:", e instanceof Error ? e.message : e);
    }
  }
}
