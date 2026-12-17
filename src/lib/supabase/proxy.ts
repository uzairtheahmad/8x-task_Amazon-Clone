import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

/** Refresh the Supabase session cookie on every request (called from src/proxy.ts). */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // Validates the JWT and refreshes it when needed. Do not remove.
  const { data } = await supabase.auth.getClaims();

  // Signed-out visitors to private account pages get a real redirect to sign in.
  // The pages check again on the server; this only avoids a streamed redirect.
  const { pathname, search } = request.nextUrl;
  if (!data?.claims && isPrivateAccountPath(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/account/sign-in";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }

  return response;
}

const PUBLIC_ACCOUNT_PAGES = ["/account/sign-in", "/account/sign-up", "/account/forgot-password"];

function isPrivateAccountPath(pathname: string) {
  // Placing an order requires an account (checkout/success and /cancelled stay open).
  if (pathname === "/checkout") return true;
  if (pathname !== "/account" && !pathname.startsWith("/account/")) return false;
  // reset-password needs the session from the email link, which /auth/confirm sets first.
  return !PUBLIC_ACCOUNT_PAGES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
