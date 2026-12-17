import "server-only";

/**
 * Server-side environment access. Public values may also be read in the
 * browser via process.env.NEXT_PUBLIC_*; secrets are only read here.
 */
function read(name: string): string | undefined {
  const value = process.env[name];
  return value && value.trim() !== "" ? value.trim() : undefined;
}

export function siteUrl(): string {
  return (read("NEXT_PUBLIC_SITE_URL") ?? "http://localhost:3000").replace(/\/$/, "");
}

export function supabaseSecretKey(): string | undefined {
  return read("SUPABASE_SECRET_KEY");
}

export function stripeSecretKey(): string | undefined {
  return read("STRIPE_SECRET_KEY");
}

export function stripeWebhookSecret(): string | undefined {
  return read("STRIPE_WEBHOOK_SECRET");
}

/** Missing server configuration, as a list a developer can act on. */
export function missingCheckoutConfig(): string[] {
  const missing: string[] = [];
  if (!supabaseSecretKey()) missing.push("SUPABASE_SECRET_KEY");
  if (!stripeSecretKey()) missing.push("STRIPE_SECRET_KEY");
  const key = stripeSecretKey();
  if (key && !key.startsWith("sk_test_") && !key.startsWith("rk_test_")) {
    missing.push("STRIPE_SECRET_KEY must be a TEST mode key (sk_test_...)");
  }
  return missing;
}
