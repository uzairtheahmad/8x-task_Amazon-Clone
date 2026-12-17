"use server";

import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { getCart } from "@/lib/cart";
import { checkoutSchema, type CheckoutFields, type CheckoutState } from "@/lib/checkout-schema";
import { missingCheckoutConfig, siteUrl } from "@/lib/env";
import { attachCheckoutSession, closeUnpaidOrder, createPendingOrder, OutOfStockError } from "@/lib/orders";
import { SHIPPING_METHODS } from "@/lib/shipping";
import { getStripe } from "@/lib/stripe";

const FIELDS: CheckoutFields[] = [
  "email", "name", "phone", "line1", "line2", "city", "state", "postalCode", "country", "shippingMethod",
];

export async function startCheckout(_prev: CheckoutState, formData: FormData): Promise<CheckoutState> {
  const values = Object.fromEntries(FIELDS.map((f) => [f, String(formData.get(f) ?? "")])) as Record<CheckoutFields, string>;

  const parsed = checkoutSchema.safeParse(values);
  if (!parsed.success) {
    const fieldErrors: CheckoutState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as CheckoutFields;
      fieldErrors[key] ??= issue.message;
    }
    return { status: "error", message: "Please fix the highlighted fields.", fieldErrors, values };
  }
  const input = parsed.data;

  const user = await getUser();
  if (!user) {
    return { status: "error", message: "Please sign in to place your order. Your cart is saved.", values };
  }

  const missing = missingCheckoutConfig();
  if (missing.length > 0) {
    console.error("[checkout] not configured:", missing.join(", "));
    return {
      status: "error",
      message: "Checkout isn't available right now because the store's payment setup is incomplete. Please try again later.",
      values,
    };
  }

  // Re-price the cart on the server. Nothing the browser sends is trusted.
  let cart;
  try {
    cart = await getCart();
  } catch {
    return { status: "error", message: "We couldn't load your cart. Please try again.", values };
  }
  if (cart.itemCount === 0) {
    return { status: "error", message: "Your cart is empty, so there's nothing to check out.", values };
  }
  if (cart.hasIssues) {
    return {
      status: "error",
      message: "Some items in your cart changed (price, stock or availability). Review your cart, then try again.",
      values,
    };
  }

  let order;
  try {
    order = await createPendingOrder({
      userId: user.id,
      // Orders belong to the signed-in account, so use its email, not the form's.
      email: user.email ?? input.email,
      name: input.name,
      phone: input.phone,
      address: {
        line1: input.line1,
        line2: input.line2,
        city: input.city,
        state: input.state,
        postalCode: input.postalCode,
        country: input.country,
      },
      method: input.shippingMethod,
      cart,
    });
  } catch (error) {
    if (error instanceof OutOfStockError) {
      return { status: "error", message: "An item in your cart just sold out. Review your cart, then try again.", values };
    }
    return { status: "error", message: "We couldn't create your order. Please try again in a moment.", values };
  }

  let sessionUrl: string | null = null;
  try {
    const site = siteUrl();
    const session = await getStripe().checkout.sessions.create(
      {
        mode: "payment",
        // Charge in USD exactly as the order was priced; no local-currency conversion.
        adaptive_pricing: { enabled: false },
        client_reference_id: order.id,
        customer_email: user.email ?? input.email,
        line_items: cart.lines
          .filter((l) => l.quantity > 0)
          .map((l) => ({
            quantity: l.quantity,
            price_data: {
              currency: "usd",
              unit_amount: l.unitPriceCents,
              product_data: {
                name: l.variantName && l.variantName !== "Default" ? `${l.name} (${l.variantName})` : l.name,
                images: l.imageUrl ? [l.imageUrl] : undefined,
                metadata: { sku: l.sku },
              },
            },
          })),
        shipping_options: [
          {
            shipping_rate_data: {
              type: "fixed_amount",
              display_name: SHIPPING_METHODS[input.shippingMethod].label,
              fixed_amount: { amount: order.shippingCents, currency: "usd" },
            },
          },
        ],
        metadata: { order_id: order.id, order_number: order.orderNumber },
        payment_intent_data: { metadata: { order_id: order.id, order_number: order.orderNumber } },
        success_url: `${site}/api/checkout/complete?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${site}/api/checkout/cancel?session_id={CHECKOUT_SESSION_ID}`,
        expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
      },
      { idempotencyKey: `checkout-${order.id}` },
    );
    if (session.amount_total !== null && session.amount_total !== order.totalCents) {
      // Should never happen; refuse rather than charge an unexpected amount.
      throw new Error(`Stripe total ${session.amount_total} != order total ${order.totalCents}`);
    }
    await attachCheckoutSession(order.id, session.id);
    sessionUrl = session.url;
  } catch (error) {
    console.error("[checkout] Stripe session failed:", error instanceof Error ? error.message : error);
    await closeUnpaidOrder(order.id, "failed").catch(() => {});
    return {
      status: "error",
      message: "We couldn't connect to our payment provider. You have not been charged. Please try again.",
      values,
    };
  }

  if (!sessionUrl) {
    return { status: "error", message: "We couldn't start the payment. You have not been charged.", values };
  }
  redirect(sessionUrl);
}
