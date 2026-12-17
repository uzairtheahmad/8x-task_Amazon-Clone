import { OrderStatusBadge } from "@/components/orders/order-status";
import { formatPrice } from "@/lib/money";
import type { Order } from "@/lib/orders";

/** Items, total and delivery address shown under a tracking result. */
export function TrackedOrderSummary({ order, sample = false }: { order: Order; sample?: boolean }) {
  return (
    <div className="card animate-fade-up space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">
          {sample ? "Sample order" : "Order"} {order.orderNumber}
        </h2>
        {sample ? (
          <span className="inline-flex rounded-full bg-[#fffaeb] px-2.5 py-1 text-xs font-bold text-[#b54708]">Sample (demo data)</span>
        ) : (
          <OrderStatusBadge order={order} />
        )}
      </div>
      <ul className="divide-y divide-line text-sm">
        {order.items.map((i) => (
          <li key={i.id} className="flex justify-between gap-4 py-2">
            <span>
              {i.quantity} × {i.productName}
              {i.variantName && i.variantName !== "Default" ? ` (${i.variantName})` : ""}
            </span>
            <span className="font-semibold">{formatPrice(i.lineTotalCents)}</span>
          </li>
        ))}
      </ul>
      <dl className="space-y-1 border-t border-line pt-3 text-sm">
        <div className="flex justify-between font-bold">
          <dt>Total</dt>
          <dd>{formatPrice(order.totalCents)}</dd>
        </div>
        <div className="flex justify-between text-muted">
          <dt>Delivery</dt>
          <dd>{order.shippingMethod}</dd>
        </div>
      </dl>
      <p className="text-sm">
        <span className="font-bold">Delivering to</span>{" "}
        <span className="text-muted">
          {order.shippingName}, {order.shippingAddress.line1}, {order.shippingAddress.city}
          {order.shippingAddress.state ? `, ${order.shippingAddress.state}` : ""} {order.shippingAddress.postalCode}
        </span>
      </p>
      <p className="text-xs text-muted">
        {sample
          ? "This is made-up demo data: no order was placed and nothing was paid."
          : "Payments are processed in Stripe test mode: no real charge is made."}
      </p>
    </div>
  );
}
