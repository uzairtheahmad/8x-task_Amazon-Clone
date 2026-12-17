/**
 * Order tracking, simulated.
 *
 * The store has no carrier integration, so delivery progress is estimated from
 * when the order was paid and which shipping method was chosen. The same order
 * always produces the same timeline, and it moves forward on its own as time
 * passes. Everything built here is labelled as simulated in the UI.
 */

export type StageId =
  | "placed"
  | "confirmed"
  | "preparing"
  | "dispatched"
  | "in_transit"
  | "out_for_delivery"
  | "delivered";

export const STAGES: { id: StageId; label: string }[] = [
  { id: "placed", label: "Order placed" },
  { id: "confirmed", label: "Order confirmed" },
  { id: "preparing", label: "Preparing and packing" },
  { id: "dispatched", label: "Dispatched" },
  { id: "in_transit", label: "In transit" },
  { id: "out_for_delivery", label: "Out for delivery" },
  { id: "delivered", label: "Delivered" },
];

/** Hours after payment at which each stage starts (placed uses the order time). */
const SCHEDULE: Record<"standard" | "express", Record<Exclude<StageId, "placed" | "confirmed">, number>> = {
  standard: { preparing: 0.75, dispatched: 18, in_transit: 22, out_for_delivery: 70, delivered: 76 },
  express: { preparing: 0.5, dispatched: 5, in_transit: 7, out_for_delivery: 22, delivered: 26 },
};

export const FULFILMENT_CENTRE = "Shoplane fulfilment centre, Columbus, OH";

export type StageState = "done" | "current" | "upcoming";

export type TrackingStage = {
  id: StageId;
  label: string;
  detail: string;
  location: string | null;
  /** When the stage happened (done/current) or is expected (upcoming). ISO string. */
  at: string;
  state: StageState;
};

export type Tracking =
  | {
      kind: "journey";
      stages: TrackingStage[];
      currentIndex: number;
      /** 0..1 along the route, including progress inside the current stage. */
      progress: number;
      delivered: boolean;
      estimatedArrival: string;
      trackingNumber: string;
      carrier: string;
      headline: string;
    }
  | { kind: "awaiting_payment"; placedAt: string }
  | { kind: "cancelled"; placedAt: string; reason: "cancelled" | "payment_failed" };

export type TrackableOrder = {
  orderNumber: string;
  status: string;
  createdAt: string;
  paidAt: string | null;
  shippingMethod: string;
  shippingAddress: { city: string; state: string };
};

const HOUR = 3_600_000;

export function trackingNumberFor(orderNumber: string): string {
  // Stable, carrier-style reference derived from the order number.
  const digits = orderNumber.replace(/\D/g, "");
  let h = 7;
  for (const c of orderNumber) h = (h * 31 + c.charCodeAt(0)) % 1_000_000;
  return `SLC${digits.padStart(6, "0")}${String(h).padStart(6, "0")}`;
}

export function buildTracking(order: TrackableOrder, now: Date = new Date()): Tracking {
  if (order.status === "pending_payment") return { kind: "awaiting_payment", placedAt: order.createdAt };
  if (order.status === "cancelled" || order.status === "payment_failed") {
    return { kind: "cancelled", placedAt: order.createdAt, reason: order.status === "payment_failed" ? "payment_failed" : "cancelled" };
  }

  // Orders store the method's label ("Express delivery"); accept the key too.
  const method = /express/i.test(order.shippingMethod) ? "express" : "standard";
  const placed = new Date(order.createdAt).getTime();
  const confirmed = new Date(order.paidAt ?? order.createdAt).getTime();
  const plan = SCHEDULE[method];
  const city = [order.shippingAddress.city, order.shippingAddress.state].filter(Boolean).join(", ");
  const station = order.shippingAddress.city ? `${order.shippingAddress.city} delivery station` : "Local delivery station";

  const times: Record<StageId, number> = {
    placed,
    confirmed,
    preparing: confirmed + plan.preparing * HOUR,
    dispatched: confirmed + plan.dispatched * HOUR,
    in_transit: confirmed + plan.in_transit * HOUR,
    out_for_delivery: confirmed + plan.out_for_delivery * HOUR,
    delivered: confirmed + plan.delivered * HOUR,
  };
  // An order marked fulfilled by the store has at least been dispatched.
  if (order.status === "fulfilled") {
    times.dispatched = Math.min(times.dispatched, now.getTime());
    times.preparing = Math.min(times.preparing, times.dispatched);
  }

  const details: Record<StageId, { detail: string; location: string | null }> = {
    placed: { detail: "We received your order.", location: null },
    confirmed: { detail: "Payment confirmed (test mode: no real charge was made).", location: null },
    preparing: { detail: "Your items are being picked, checked and packed.", location: FULFILMENT_CENTRE },
    dispatched: { detail: "Your parcel left the fulfilment centre with Shoplane Courier.", location: FULFILMENT_CENTRE },
    in_transit: { detail: `On the way to the ${station}.`, location: "Regional sort hub" },
    out_for_delivery: { detail: "Your parcel is with the driver and will arrive today.", location: station },
    delivered: { detail: "Delivered to your address.", location: city || null },
  };

  const t = now.getTime();
  let currentIndex = 0;
  STAGES.forEach((s, i) => {
    if (times[s.id] <= t) currentIndex = i;
  });
  const delivered = currentIndex === STAGES.length - 1;

  const stages: TrackingStage[] = STAGES.map((s, i) => ({
    id: s.id,
    label: s.label,
    ...details[s.id],
    at: new Date(times[s.id]).toISOString(),
    state: i < currentIndex ? "done" : i === currentIndex ? (delivered ? "done" : "current") : "upcoming",
  }));

  // Move the van part of the way towards the next stop, but never all the way:
  // it only reaches a marker when that stage has actually started.
  let partial = 0;
  if (!delivered) {
    const start = times[STAGES[currentIndex].id];
    const end = times[STAGES[currentIndex + 1].id];
    partial = end > start ? Math.min(0.85, Math.max(0, (t - start) / (end - start))) : 0;
  }
  const progress = Math.min(1, (currentIndex + partial) / (STAGES.length - 1));

  const headline = delivered
    ? "Delivered"
    : currentIndex >= 5
      ? "Arriving today"
      : currentIndex >= 3
        ? "On its way"
        : "Getting your order ready";

  return {
    kind: "journey",
    stages,
    currentIndex,
    progress,
    delivered,
    estimatedArrival: new Date(times.delivered).toISOString(),
    trackingNumber: trackingNumberFor(order.orderNumber),
    carrier: "Shoplane Courier",
    headline,
  };
}
