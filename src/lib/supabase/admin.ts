import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { supabaseSecretKey } from "@/lib/env";
import type { Database } from "./types";

/**
 * Privileged client using the Supabase secret key. Bypasses RLS, so it is only
 * used on the server for order creation, payment updates and guest order
 * lookup. Never import this from a Client Component.
 */
export function createAdminClient() {
  const key = supabaseSecretKey();
  if (!key) {
    throw new Error("SUPABASE_SECRET_KEY is not set");
  }
  return createSupabaseClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
