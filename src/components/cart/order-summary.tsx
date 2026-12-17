import type { ReactNode } from "react";
import { formatPrice } from "@/lib/money";

/** Totals box. `estimate` marks figures that may change at checkout. */
export function OrderSummary({
  itemCount,
  subtotalCents,
  shipping,
  totalCents,
  totalLabel = "Total",
  note,
  children,
}: {
  itemCount: number;
  subtotalCents: number;
  shipping: { label: string; cents: number | null; hint?: string };
  totalCents: number;
  totalLabel?: string;
  note?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="card space-y-4 p-5">
      <h2 className="text-lg font-bold">Order summary</h2>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-muted">
            Subtotal ({itemCount} item{itemCount === 1 ? "" : "s"})
          </dt>
          <dd className="font-semibold">{formatPrice(subtotalCents)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted">
            {shipping.label}
            {shipping.hint && <span className="block text-xs">{shipping.hint}</span>}
          </dt>
          <dd className="font-semibold">{shipping.cents === null ? "—" : shipping.cents === 0 ? "Free" : formatPrice(shipping.cents)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Tax</dt>
          <dd className="font-semibold">{formatPrice(0)}</dd>
        </div>
        <div className="flex justify-between gap-4 border-t border-line pt-3 text-base">
          <dt className="font-bold">{totalLabel}</dt>
          <dd className="font-extrabold">{formatPrice(totalCents)}</dd>
        </div>
      </dl>
      {note && <div className="text-xs leading-relaxed text-muted">{note}</div>}
      {children}
    </div>
  );
}
