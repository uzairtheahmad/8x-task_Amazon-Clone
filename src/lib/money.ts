const formatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/** Format integer cents as a price, e.g. 12900 -> "$129.00". */
export function formatPrice(cents: number): string {
  return formatter.format(cents / 100);
}

/** Whole-number percentage saved versus the compare-at price, or 0. */
export function discountPercent(priceCents: number, compareAtCents: number | null | undefined): number {
  if (!compareAtCents || compareAtCents <= priceCents) return 0;
  return Math.round((1 - priceCents / compareAtCents) * 100);
}
