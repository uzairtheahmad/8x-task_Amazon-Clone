export const FREE_SHIPPING_THRESHOLD_CENTS = 5000;

export const SHIPPING_METHODS = {
  standard: { label: "Standard delivery", detail: "3-5 business days", cents: 499 },
  express: { label: "Express delivery", detail: "1-2 business days", cents: 1299 },
} as const;

export type ShippingMethod = keyof typeof SHIPPING_METHODS;

/** Shipping charge in cents. Standard is free at or above the threshold. */
export function shippingCents(method: ShippingMethod, subtotalCents: number): number {
  if (method === "standard" && subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS) return 0;
  return SHIPPING_METHODS[method].cents;
}
