import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { OrderDetails } from "@/components/orders/order-details";
import { OrderTracking, OrderTrackingSkeleton } from "@/components/orders/order-tracking";
import { Notice } from "@/components/ui/notice";
import { getUser } from "@/lib/auth";
import { getMyOrder } from "@/lib/orders";

export const metadata: Metadata = { title: "Track your order", robots: { index: false } };

export default function OrderPage({ params }: PageProps<"/account/orders/[number]">) {
  return (
    <div className="container-page max-w-3xl py-8">
      <Suspense fallback={<OrderPageSkeleton />}>
        <Order params={params} />
      </Suspense>
    </div>
  );
}

function OrderPageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-4 w-48 animate-pulse rounded bg-surface" />
      <div className="h-8 w-56 animate-pulse rounded bg-surface" />
      <OrderTrackingSkeleton />
      <div className="h-64 animate-pulse rounded-2xl bg-surface" />
    </div>
  );
}

async function Order({ params }: { params: PageProps<"/account/orders/[number]">["params"] }) {
  const { number } = await params;
  const user = await getUser();
  if (!user) redirect(`/account/sign-in?next=${encodeURIComponent(`/account/orders/${number}`)}`);
  if (!/^SL-\d{6,}$/.test(number)) notFound();

  let order;
  try {
    // RLS limits this to the signed-in customer's own orders.
    order = await getMyOrder(number);
  } catch {
    return (
      <Notice tone="error" title="We couldn't load this order right now">
        Please <Link href={`/account/orders/${number}`}>try again</Link> in a moment, or go back to{" "}
        <Link href="/account">your orders</Link>.
      </Notice>
    );
  }
  if (!order) notFound();

  // Read after the request data above, so this is the time of the request.
  const now = new Date().toISOString();
  return (
    <>
      <Breadcrumbs items={[{ label: "Your account", href: "/account" }, { label: order.orderNumber }]} />
      <h1 className="mb-6 text-2xl font-extrabold">Order {order.orderNumber}</h1>
      <div className="space-y-6">
        <OrderTracking order={order} initialNow={now} />
        <OrderDetails order={order} />
      </div>
      <p className="mt-6 text-sm text-muted">
        Payments are processed in Stripe test mode; no real charge was made. <Link href="/help/faq" className="link">Questions?</Link>
      </p>
    </>
  );
}
