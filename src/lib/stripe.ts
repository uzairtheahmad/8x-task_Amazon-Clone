import "server-only";
import Stripe from "stripe";
import { stripeSecretKey } from "@/lib/env";

let client: Stripe | null = null;

/** Stripe client (test mode only). Throws if the key is missing or live. */
export function getStripe(): Stripe {
  const key = stripeSecretKey();
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  if (!key.startsWith("sk_test_") && !key.startsWith("rk_test_")) {
    throw new Error("Refusing to use a live Stripe key: this store runs in test mode only");
  }
  client ??= new Stripe(key, { appInfo: { name: "Shoplane storefront" } });
  return client;
}
