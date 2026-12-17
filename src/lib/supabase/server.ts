import "server-only";
import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import type { Database } from "./types";

/**
 * Request-scoped client that acts as the signed-in customer (or anonymous).
 * Reads the session from cookies; RLS decides what it can see.
 */
export async function createClient() {
  const cookieStore = await cookies();
  // Supabase checks the session's expiry with Date.now(); tell Next.js the
  // client does request-time work so it is never captured in a prerender.
  await io();
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Called from a Server Component: cookies are read-only there.
            // The proxy refreshes sessions, so this is safe to ignore.
          }
        },
      },
    },
  );
}
