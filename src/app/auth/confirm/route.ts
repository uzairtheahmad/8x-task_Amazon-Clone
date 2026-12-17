import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { mergeGuestCartInto } from "@/lib/cart";
import { safeNext } from "@/lib/safe-redirect";
import { createClient } from "@/lib/supabase/server";

/**
 * Landing page for links in Supabase auth emails (sign-up confirmation and
 * password recovery). Supports both the PKCE `code` flow and `token_hash`.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safeNext(params.get("next"), "/account");
  const supabase = await createClient();

  let ok = false;
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;
  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type) {
    ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  }

  if (!ok) {
    return NextResponse.redirect(new URL("/account/sign-in?notice=link-expired", request.url), 303);
  }
  await mergeGuestCartInto(supabase);
  return NextResponse.redirect(new URL(next, request.url), 303);
}
