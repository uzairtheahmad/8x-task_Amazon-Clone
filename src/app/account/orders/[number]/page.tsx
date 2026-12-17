import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { OrderDetails } from "@/components/orders/order-details";
import { getUser } from "@/lib/auth";
import { getMyOrder } from "@/lib/orders";

export const metadata: Metadata = { title: "Order details", robots: { index: false } };

export default function OrderPage({ params }: PageProps<"/account/orders/[number]">) {
  return (
    <div className="container-page max-w-3xl py-8">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface" aria-busy="true" />}>
        <Order params={params} />
      </Suspense>
    </div>
  );
}

async function Order({ params }: { params: PageProps<"/account/orders/[number]">["params"] }) {
  const { number } = await params;
  const user = await getUser();
  if (!user) redirect(`/account/sign-in?next=${encodeURIComponent(`/account/orders/${number}`)}`);
  if (!/^SL-\d{6,}$/.test(number)) notFound();
  // RLS limits this to the signed-in customer's own orders.
  const order = await getMyOrder(number);
  if (!order) notFound();
  return (
    <>
      <Breadcrumbs items={[{ label: "Your account", href: "/account" }, { label: order.orderNumber }]} />
      <h1 className="mb-6 text-2xl font-extrabold">Order {order.orderNumber}</h1>
      <OrderDetails order={order} />
      <p className="mt-6 text-sm text-muted">
        Payments are processed in Stripe test mode; no real charge was made. <Link href="/help/faq" className="link">Questions?</Link>
      </p>
    </>
  );
}
