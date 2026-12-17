import Image from "next/image";
import Link from "next/link";
import { OrderStatusBadge } from "@/components/orders/order-status";
import { COUNTRIES } from "@/lib/checkout-schema";
import { formatPrice } from "@/lib/money";
import type { Order } from "@/lib/orders";
import { SHIPPING_METHODS, type ShippingMethod } from "@/lib/shipping";

export function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(iso)) + " UTC";
}

export function OrderDetails({ order }: { order: Order }) {
  const a = order.shippingAddress;
  const country = COUNTRIES.find((c) => c.code === a.country)?.name ?? a.country;
  const method = SHIPPING_METHODS[order.shippingMethod as ShippingMethod]?.label ?? order.shippingMethod;
  return (
    <div className="card divide-y divide-line">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <p className="text-sm text-muted">Order number</p>
          <p className="text-lg font-extrabold">{order.orderNumber}</p>
        </div>
        <div className="text-right">
          <OrderStatusBadge order={order} />
          <p className="mt-1 text-xs text-muted">Placed {formatDate(order.createdAt)}</p>
        </div>
      </div>

      <ul className="divide-y divide-line px-5" aria-label="Items">
        {order.items.map((item) => (
          <li key={item.id} className="flex items-center gap-4 py-4">
            <span className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-surface">
              {item.imageUrl && <Image src={item.imageUrl} alt="" fill sizes="64px" className="object-cover mix-blend-multiply" />}
            </span>
            <span className="min-w-0 flex-1 text-sm">
              {item.productSlug ? (
                <Link href={`/p/${item.productSlug}`} className="font-semibold hover:text-brand">
                  {item.productName}
                </Link>
              ) : (
                <span className="font-semibold">{item.productName}</span>
              )}
              {item.variantName && item.variantName !== "Default" && <span className="block text-muted">{item.variantName}</span>}
              <span className="block text-muted">
                {item.quantity} × {formatPrice(item.unitPriceCents)}
              </span>
            </span>
            <span className="font-semibold">{formatPrice(item.lineTotalCents)}</span>
          </li>
        ))}
      </ul>

      <div className="grid gap-6 p-5 text-sm sm:grid-cols-2">
        <div>
          <h3 className="font-bold">Shipping to</h3>
          <address className="mt-1 text-muted not-italic">
            {order.shippingName}
            <br />
            {a.line1}
            {a.line2 && (
              <>
                <br />
                {a.line2}
              </>
            )}
            <br />
            {a.city}, {a.state} {a.postalCode}
            <br />
            {country}
          </address>
          <p className="mt-2 text-muted">{method}</p>
        </div>
        <dl className="space-y-1.5">
          <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatPrice(order.subtotalCents)}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">Shipping</dt><dd>{order.shippingCents === 0 ? "Free" : formatPrice(order.shippingCents)}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">Tax</dt><dd>{formatPrice(order.taxCents)}</dd></div>
          <div className="flex justify-between border-t border-line pt-2 text-base font-bold"><dt>Total</dt><dd>{formatPrice(order.totalCents)}</dd></div>
        </dl>
      </div>
    </div>
  );
}
