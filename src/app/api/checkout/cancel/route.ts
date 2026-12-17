import { NextResponse, type NextRequest } from "next/server";
import { closeUnpaidOrder, getOrderBySessionId } from "@/lib/orders";
import { getStripe } from "@/lib/stripe";

/**
 * Stripe sends the customer here when they leave Checkout without paying.
 * We expire the Stripe session (so it can't be paid later), cancel the order
 * and return its stock. The cart is left untouched so they can try again.
 */
export async function GET(request: NextRequest) {
  const sessionId = request.nextUrl.searchParams.get("session_id") ?? "";
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url), 303);
  if (!/^cs_test_[A-Za-z0-9]+$/.test(sessionId)) return to("/checkout/cancelled");

  try {
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const order = await getOrderBySessionId(session.id);
    if (!order) return to("/checkout/cancelled");
    if (session.payment_status === "paid" || order.paymentStatus === "paid") {
      // Paid after all (e.g. back button after paying): show the confirmation.
      return to(`/api/checkout/complete?session_id=${encodeURIComponent(session.id)}`);
    }
    if (session.status === "open") {
      await stripe.checkout.sessions.expire(session.id);
    }
    await closeUnpaidOrder(order.id, "cancelled");
    return to(`/checkout/cancelled?order=${encodeURIComponent(order.orderNumber)}`);
  } catch (error) {
    console.error("[checkout/cancel]", error instanceof Error ? error.message : error);
    return to("/checkout/cancelled");
  }
}
