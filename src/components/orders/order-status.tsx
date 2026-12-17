import type { Order } from "@/lib/orders";

const LABELS: Record<Order["status"], { text: string; tone: string }> = {
  pending_payment: { text: "Awaiting payment", tone: "bg-[#fffaeb] text-[#b54708]" },
  paid: { text: "Paid (test mode)", tone: "bg-success-soft text-save" },
  payment_failed: { text: "Payment failed", tone: "bg-danger-soft text-danger" },
  cancelled: { text: "Cancelled", tone: "bg-surface text-muted" },
  fulfilled: { text: "Shipped", tone: "bg-brand-soft text-brand" },
};

export function OrderStatusBadge({ order }: { order: Pick<Order, "status" | "paymentStatus"> }) {
  const label =
    order.status === "cancelled" && order.paymentStatus === "expired"
      ? { text: "Expired (not paid)", tone: "bg-surface text-muted" }
      : LABELS[order.status];
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${label.tone}`}>{label.text}</span>;
}
