import type { Order } from "@/lib/orders";
import { SHIPPING_METHODS } from "@/lib/shipping";

/**
 * A made-up order for previewing order tracking without signing up or paying.
 * It never touches the database: lookups for these exact details are answered
 * from here, and real order numbers start at SL-100001, so it can't collide
 * with (or reveal) a customer's order.
 */
export const SAMPLE_ORDER_NUMBER = "SL-000001";
export const SAMPLE_ORDER_EMAIL = "sample@example.com";

const HOUR = 3_600_000;

export function isSampleOrderLookup(orderNumber: string, email: string): boolean {
  return orderNumber.trim().toUpperCase() === SAMPLE_ORDER_NUMBER && email.trim().toLowerCase() === SAMPLE_ORDER_EMAIL;
}

/** Placed 40 hours before `now` with standard delivery, so it's "In transit" with stages either side. */
export function buildSampleOrder(now: Date): Order {
  const placed = new Date(now.getTime() - 40 * HOUR);
  const paid = new Date(placed.getTime() + 2 * 60_000);
  const items = [
    { slug: "stride-runner-sneakers", name: "Stride Runner Sneakers", variant: "Size 9", unit: 8900, qty: 1 },
    { slug: "coastline-polarized-sunglasses", name: "Coastline Polarized Sunglasses", variant: "Default", unit: 3900, qty: 2 },
  ];
  const subtotal = items.reduce((s, i) => s + i.unit * i.qty, 0);
  return {
    id: "sample-order",
    orderNumber: SAMPLE_ORDER_NUMBER,
    email: SAMPLE_ORDER_EMAIL,
    status: "paid",
    paymentStatus: "paid",
    subtotalCents: subtotal,
    shippingCents: 0,
    taxCents: 0,
    totalCents: subtotal,
    shippingMethod: SHIPPING_METHODS.standard.label,
    shippingName: "Sample Customer",
    shippingPhone: null,
    shippingAddress: { line1: "100 Example Avenue", city: "Springfield", state: "IL", postalCode: "62701", country: "US" },
    createdAt: placed.toISOString(),
    paidAt: paid.toISOString(),
    items: items.map((i, n) => ({
      id: `sample-item-${n}`,
      productSlug: i.slug,
      productName: i.name,
      variantName: i.variant,
      sku: `SAMPLE-${n + 1}`,
      imageUrl: null,
      unitPriceCents: i.unit,
      quantity: i.qty,
      lineTotalCents: i.unit * i.qty,
    })),
  };
}
