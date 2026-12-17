import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { stripeWebhookSecret } from "@/lib/env";
import { closeUnpaidOrder, getOrderIdForSession, markOrderPaid } from "@/lib/orders";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Stripe webhook: the source of truth for payment outcomes.
 * Events handled:
 *   checkout.session.completed               paid now (cards) or pending (async methods)
 *   checkout.session.async_payment_succeeded paid later
 *   checkout.session.async_payment_failed    payment failed, stock released
 *   checkout.session.expired                 abandoned/cancelled, stock released
 * Each event id is recorded once in payment_events, so retries are harmless.
 */
export async function POST(request: NextRequest) {
  const secret = stripeWebhookSecret();
  if (!secret) {
    console.error("[webhook] STRIPE_WEBHOOK_SECRET is not set");
    return NextResponse.json({ error: "Webhook not configured" }, { status: 500 });
  }
  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(await request.text(), signature, secret);
  } catch (error) {
    console.error("[webhook] signature check failed:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (!event.type.startsWith("checkout.session.")) {
    return NextResponse.json({ received: true, ignored: event.type });
  }

  const session = event.data.object as Stripe.Checkout.Session;
  try {
    const orderId = (session.metadata?.order_id as string | undefined) ?? (await getOrderIdForSession(session.id));
    if (!orderId) return NextResponse.json({ received: true, ignored: "unknown order" });

    const admin = createAdminClient();
    const { error: dupError } = await admin
      .from("payment_events")
      .insert({ stripe_event_id: event.id, type: event.type, order_id: orderId });
    if (dupError) {
      if (dupError.code === "23505") return NextResponse.json({ received: true, duplicate: true });
      throw new Error(dupError.message);
    }

    const intent = typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? null);
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        if (session.payment_status === "paid") await markOrderPaid(orderId, intent);
        break;
      case "checkout.session.async_payment_failed":
        await closeUnpaidOrder(orderId, "failed");
        break;
      case "checkout.session.expired":
        await closeUnpaidOrder(orderId, "expired");
        break;
    }
    revalidateTag("catalog", "max"); // stock changed
    return NextResponse.json({ received: true });
  } catch (error) {
    // 500 makes Stripe retry later; the event row is removed so the retry is processed.
    console.error("[webhook] processing failed:", error instanceof Error ? error.message : error);
    await createAdminClient().from("payment_events").delete().eq("stripe_event_id", event.id);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
