import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CheckIcon } from "@/components/icons";
import { OrderDetails } from "@/components/orders/order-details";
import { Notice } from "@/components/ui/notice";
import { getUser } from "@/lib/auth";
import { getOrderBySessionId } from "@/lib/orders";

export const metadata: Metadata = { title: "Order confirmation", robots: { index: false } };

export default function SuccessPage({ searchParams }: PageProps<"/checkout/success">) {
  return (
    <div className="container-page max-w-3xl py-10">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface" aria-busy="true" aria-label="Loading your order" />}>
        <Confirmation searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Confirmation({ searchParams }: { searchParams: PageProps<"/checkout/success">["searchParams"] }) {
  const raw = (await searchParams).session_id;
  const sessionId = typeof raw === "string" && /^cs_test_[A-Za-z0-9]+$/.test(raw) ? raw : null;
  if (!sessionId) return <Missing />;

  let order, user;
  try {
    [order, user] = await Promise.all([getOrderBySessionId(sessionId), getUser()]);
  } catch {
    return (
      <Notice tone="error" title="We couldn't load your order right now">
        If you completed payment, your order is safe. Check <Link href="/orders/track">Track your order</Link> in a few minutes.
      </Notice>
    );
  }
  if (!order) return <Missing />;

  const paid = order.paymentStatus === "paid";
  const failed = order.status === "payment_failed";
  const cancelled = order.status === "cancelled";

  return (
    <div className="space-y-6">
      {paid ? (
        <div className="text-center">
          <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-success-soft text-save">
            <CheckIcon size={34} />
          </span>
          <h1 className="mt-4 text-3xl font-extrabold">Thank you, your order is confirmed</h1>
          <p className="mt-2 text-muted">
            Order <strong className="text-ink">{order.orderNumber}</strong> for {order.email}. Keep this number to track your order.
          </p>
        </div>
      ) : failed ? (
        <Notice tone="error" title="Your payment didn't go through">
          Order {order.orderNumber} was not paid and you have not been charged. Your cart is still saved. <Link href="/cart">Return to your cart</Link> to try again.
        </Notice>
      ) : cancelled ? (
        <Notice tone="info" title="This order was cancelled">
          Order {order.orderNumber} was not paid. <Link href="/cart">Return to your cart</Link> to try again.
        </Notice>
      ) : (
        <Notice tone="info" title="We're confirming your payment" live>
          Order {order.orderNumber} has been placed and your payment is still processing. This page will show the final result when you refresh it; we&apos;ll also
          update the order automatically.
        </Notice>
      )}

      <Notice tone="info" title="Test mode">
        This store uses Stripe test mode. No real card was charged and nothing will be shipped.
      </Notice>

      <OrderDetails order={order} />

      <div className="flex flex-wrap justify-center gap-3">
        {user ? (
          <Link href={`/account/orders/${order.orderNumber}`} className="btn-primary">
            Track your order
          </Link>
        ) : null}
        <Link href="/" className={user ? "btn-secondary" : "btn-primary"}>
          Continue shopping
        </Link>
        {user ? null : (
          <Link href="/orders/track" className="btn-secondary">
            Track this order later
          </Link>
        )}
      </div>
    </div>
  );
}

function Missing() {
  return (
    <div className="text-center">
      <h1 className="text-2xl font-extrabold">We couldn&apos;t find that order</h1>
      <p className="mt-2 text-muted">
        If you just paid, your order is safe: look it up on <Link href="/orders/track" className="link">Track your order</Link> using the order number
        and email from your receipt.
      </p>
    </div>
  );
}
