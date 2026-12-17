import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Json, OrderStatus, PaymentStatus } from "@/lib/supabase/types";
import type { PricedCart } from "@/lib/cart";
import { SHIPPING_METHODS, shippingCents, type ShippingMethod } from "@/lib/shipping";

export type ShippingAddress = {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
};

export type OrderItem = {
  id: string;
  productSlug: string | null;
  productName: string;
  variantName: string;
  sku: string;
  imageUrl: string | null;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
};

export type Order = {
  id: string;
  orderNumber: string;
  email: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  subtotalCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  shippingMethod: string;
  shippingName: string;
  shippingPhone: string | null;
  shippingAddress: ShippingAddress;
  createdAt: string;
  paidAt: string | null;
  items: OrderItem[];
};

export class OutOfStockError extends Error {}

const ORDER_SELECT =
  "id, order_number, email, status, payment_status, subtotal_cents, shipping_cents, tax_cents, total_cents, " +
  "shipping_method, shipping_name, shipping_phone, shipping_address, created_at, paid_at, " +
  "items:order_items(id, product_slug, product_name, variant_name, sku, image_url, unit_price_cents, quantity, line_total_cents, created_at)";

type OrderRow = {
  id: string;
  order_number: string;
  email: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  subtotal_cents: number;
  shipping_cents: number;
  tax_cents: number;
  total_cents: number;
  shipping_method: string;
  shipping_name: string;
  shipping_phone: string | null;
  shipping_address: Json;
  created_at: string;
  paid_at: string | null;
  items: {
    id: string;
    product_slug: string | null;
    product_name: string;
    variant_name: string;
    sku: string;
    image_url: string | null;
    unit_price_cents: number;
    quantity: number;
    line_total_cents: number;
    created_at: string;
  }[];
};

function mapOrder(r: OrderRow): Order {
  const a = (r.shipping_address ?? {}) as Record<string, string>;
  return {
    id: r.id,
    orderNumber: r.order_number,
    email: r.email,
    status: r.status,
    paymentStatus: r.payment_status,
    subtotalCents: r.subtotal_cents,
    shippingCents: r.shipping_cents,
    taxCents: r.tax_cents,
    totalCents: r.total_cents,
    shippingMethod: r.shipping_method,
    shippingName: r.shipping_name,
    shippingPhone: r.shipping_phone,
    shippingAddress: {
      line1: a.line1 ?? "",
      line2: a.line2 || undefined,
      city: a.city ?? "",
      state: a.state ?? "",
      postalCode: a.postal_code ?? "",
      country: a.country ?? "",
    },
    createdAt: r.created_at,
    paidAt: r.paid_at,
    items: [...(r.items ?? [])]
      .sort((x, y) => x.created_at.localeCompare(y.created_at))
      .map((i) => ({
        id: i.id,
        productSlug: i.product_slug,
        productName: i.product_name,
        variantName: i.variant_name,
        sku: i.sku,
        imageUrl: i.image_url,
        unitPriceCents: i.unit_price_cents,
        quantity: i.quantity,
        lineTotalCents: i.line_total_cents,
      })),
  };
}

function dbError(context: string, error: { message: string }): never {
  console.error(`[orders] ${context}:`, error.message);
  throw new Error(`Order ${context} failed`);
}

/**
 * Create a pending order from a cart that was priced on the server, then
 * reserve its stock. Returns the new order; throws OutOfStockError if any
 * item sold out in the meantime (the order is then cancelled).
 */
export async function createPendingOrder(input: {
  userId: string | null;
  email: string;
  name: string;
  phone: string | null;
  address: ShippingAddress;
  method: ShippingMethod;
  cart: PricedCart;
}): Promise<{ id: string; orderNumber: string; shippingCents: number; totalCents: number }> {
  const admin = createAdminClient();
  const lines = input.cart.lines.filter((l) => l.quantity > 0 && l.productId);
  const subtotal = lines.reduce((n, l) => n + l.unitPriceCents * l.quantity, 0);
  const shipping = shippingCents(input.method, subtotal);

  const { data: order, error } = await admin
    .from("orders")
    .insert({
      user_id: input.userId,
      email: input.email,
      subtotal_cents: subtotal,
      shipping_cents: shipping,
      tax_cents: 0,
      total_cents: subtotal + shipping,
      shipping_method: SHIPPING_METHODS[input.method].label,
      shipping_name: input.name,
      shipping_phone: input.phone,
      shipping_address: {
        line1: input.address.line1,
        line2: input.address.line2 ?? "",
        city: input.address.city,
        state: input.address.state,
        postal_code: input.address.postalCode,
        country: input.address.country,
      },
    })
    .select("id, order_number")
    .single();
  if (error) dbError("create", error);

  const { error: itemsError } = await admin.from("order_items").insert(
    lines.map((l) => ({
      order_id: order.id,
      product_id: l.productId,
      variant_id: l.variantId,
      product_name: l.name,
      product_slug: l.slug,
      variant_name: l.variantName,
      sku: l.sku,
      image_url: l.imageUrl,
      unit_price_cents: l.unitPriceCents,
      quantity: l.quantity,
      line_total_cents: l.unitPriceCents * l.quantity,
    })),
  );
  if (itemsError) {
    await admin.from("orders").delete().eq("id", order.id);
    dbError("items", itemsError);
  }

  const { error: reserveError } = await admin.rpc("reserve_order_stock", { p_order_id: order.id });
  if (reserveError) {
    await admin.from("orders").update({ status: "cancelled", payment_status: "cancelled" }).eq("id", order.id);
    if (reserveError.message.includes("insufficient_stock")) throw new OutOfStockError();
    dbError("stock reservation", reserveError);
  }

  return { id: order.id, orderNumber: order.order_number, shippingCents: shipping, totalCents: subtotal + shipping };
}

export async function attachCheckoutSession(orderId: string, sessionId: string) {
  const { error } = await createAdminClient()
    .from("orders")
    .update({ stripe_checkout_session_id: sessionId })
    .eq("id", orderId);
  if (error) dbError("attach session", error);
}

/**
 * Mark an order paid. Idempotent: only the first call changes anything.
 * Also empties the customer's saved cart. Returns true if this call did it.
 */
export async function markOrderPaid(orderId: string, paymentIntentId: string | null): Promise<boolean> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("orders")
    .update({
      status: "paid",
      payment_status: "paid",
      paid_at: new Date().toISOString(),
      stripe_payment_intent_id: paymentIntentId,
    })
    .eq("id", orderId)
    .neq("payment_status", "paid")
    .select("user_id");
  if (error) dbError("mark paid", error);
  const row = data[0];
  if (row?.user_id) {
    const { error: cartError } = await admin.from("cart_items").delete().eq("user_id", row.user_id);
    if (cartError) console.error("[orders] clearing saved cart failed:", cartError.message);
  }
  return Boolean(row);
}

/**
 * Close an unpaid order (cancelled, expired or failed) and return its stock.
 * Never touches an order that has been paid.
 */
export async function closeUnpaidOrder(
  orderId: string,
  outcome: "cancelled" | "expired" | "failed",
): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin
    .from("orders")
    .update({
      status: outcome === "failed" ? "payment_failed" : "cancelled",
      payment_status: outcome,
    })
    .eq("id", orderId)
    // Only a still-pending order changes: the first outcome (e.g. the customer's
    // cancel) is kept when Stripe's later "expired" webhook arrives.
    .eq("status", "pending_payment");
  if (error) dbError("close", error);
  const { error: releaseError } = await admin.rpc("release_order_stock", { p_order_id: orderId });
  if (releaseError) dbError("release stock", releaseError);
}

export async function getOrderBySessionId(sessionId: string): Promise<Order | null> {
  const { data, error } = await createAdminClient()
    .from("orders")
    .select(ORDER_SELECT)
    .eq("stripe_checkout_session_id", sessionId)
    .maybeSingle<OrderRow>();
  if (error) dbError("load", error);
  return data ? mapOrder(data) : null;
}

export async function getOrderIdForSession(sessionId: string): Promise<string | null> {
  const { data, error } = await createAdminClient()
    .from("orders")
    .select("id")
    .eq("stripe_checkout_session_id", sessionId)
    .maybeSingle();
  if (error) dbError("load", error);
  return data?.id ?? null;
}

/** Guest lookup: the order number and the email used at checkout must both match. */
export async function findGuestOrder(orderNumber: string, email: string): Promise<Order | null> {
  const { data, error } = await createAdminClient()
    .from("orders")
    .select(ORDER_SELECT)
    .eq("order_number", orderNumber.trim().toUpperCase())
    .ilike("email", email.trim().replace(/[\\%_]/g, (c) => `\\${c}`))
    .maybeSingle<OrderRow>();
  if (error) dbError("lookup", error);
  return data ? mapOrder(data) : null;
}

/** Signed-in customer's orders. Uses their session, so RLS limits rows to their own. */
export async function listMyOrders(): Promise<Order[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(ORDER_SELECT)
    .order("created_at", { ascending: false })
    .limit(50)
    .overrideTypes<OrderRow[], { merge: false }>();
  if (error) dbError("list", error);
  return data.map(mapOrder);
}

export async function getMyOrder(orderNumber: string): Promise<Order | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(ORDER_SELECT)
    .eq("order_number", orderNumber)
    .maybeSingle<OrderRow>();
  if (error) dbError("load", error);
  return data ? mapOrder(data) : null;
}
