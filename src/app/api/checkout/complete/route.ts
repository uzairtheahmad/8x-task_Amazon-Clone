import { NextResponse, type NextRequest } from "next/server";
import { clearGuestCartCookie } from "@/lib/cart";
import { getOrderIdForSession, markOrderPaid } from "@/lib/orders";
import { getStripe } from "@/lib/stripe";

/**
 * Stripe redirects here after a successful checkout. We confirm the payment
 * with Stripe directly (so the order is updated even if the webhook hasn't
 * arrived yet), empty the cart, then show the confirmation page.
 */
export async function GET(request: NextRequest) {
  const sessionId = request.nextUrl.searchParams.get("session_id") ?? "";
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url), 303);
  if (!/^cs_test_[A-Za-z0-9]+$/.test(sessionId)) return to("/cart");

  try {
    const session = await getStripe().checkout.sessions.retrieve(sessionId);
    const orderId = (await getOrderIdForSession(session.id)) ?? null;
    if (!orderId) return to("/cart");

    if (session.payment_status === "paid") {
      const intent = typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? null);
      await markOrderPaid(orderId, intent);
    }
    if (session.status === "complete") {
      await clearGuestCartCookie();
    }
    return to(`/checkout/success?session_id=${encodeURIComponent(session.id)}`);
  } catch (error) {
    console.error("[checkout/complete]", error instanceof Error ? error.message : error);
    return to(`/checkout/success?session_id=${encodeURIComponent(sessionId)}`);
  }
}
