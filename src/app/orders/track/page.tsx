import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { TrackOrderForm } from "@/components/account/track-order-form";
import { ChevronRight, TruckIcon } from "@/components/icons";
import { getUser } from "@/lib/auth";
import { listMyOrders } from "@/lib/orders";

export const metadata: Metadata = { title: "Track your order" };

export default function TrackOrderPage() {
  return (
    <div className="container-page max-w-3xl py-10">
      <h1 className="text-2xl font-extrabold sm:text-3xl">Track your order</h1>
      <p className="mt-2 mb-6 text-muted">Enter your order number and the email you used at checkout to see where your parcel is.</p>
      <Suspense fallback={null}>
        <YourOrders />
      </Suspense>
      <TrackOrderForm />
      <FindingYourDetails />
    </div>
  );
}

/** Signed-in customers can skip the form: their own orders, read with their session (RLS). */
async function YourOrders() {
  const user = await getUser().catch(() => null);
  if (!user) return null;
  const orders = await listMyOrders().catch(() => null);
  return (
    <section className="card mb-6 p-5 sm:p-6" aria-labelledby="your-orders-heading">
      <h2 id="your-orders-heading" className="font-bold">
        Your orders
      </h2>
      {orders === null ? (
        <p className="mt-1 text-sm text-muted">
          We couldn&apos;t load your orders just now. See them in{" "}
          <Link href="/account" className="link">
            your account
          </Link>
          .
        </p>
      ) : orders.length === 0 ? (
        <p className="mt-1 text-sm text-muted">You haven&apos;t placed any orders with this account yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {orders.slice(0, 5).map((o) => (
            <li key={o.id}>
              <Link href={`/account/orders/${o.orderNumber}`} className="group flex min-h-12 items-center gap-3 py-2 text-sm hover:text-brand">
                <TruckIcon size={18} className="shrink-0 text-brand" />
                <span className="font-semibold">{o.orderNumber}</span>
                <span className="text-muted">
                  {new Date(o.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}
                </span>
                <span className="ml-auto flex items-center gap-1 font-semibold text-brand">
                  Track <ChevronRight size={16} className="transition group-hover:translate-x-0.5" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {orders && orders.length > 5 && (
        <p className="mt-2 text-sm">
          <Link href="/account" className="link">
            See all {orders.length} orders
          </Link>
        </p>
      )}
    </section>
  );
}

function FindingYourDetails() {
  return (
    <section className="mt-10 border-t border-line pt-6" aria-labelledby="lost-details-heading">
      <h2 id="lost-details-heading" className="text-lg font-bold">
        Can&apos;t find your order details?
      </h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted">
        <li>
          <strong className="text-ink">Order number:</strong> it starts with SL- and is shown on the confirmation page right after
          you pay. Shoplane is a demo store and doesn&apos;t send order emails, so note it down there.
        </li>
        <li>
          <strong className="text-ink">Email:</strong> use the email from checkout. If you were signed in, that&apos;s your account
          email.
        </li>
        <li>
          <strong className="text-ink">Ordered while signed in?</strong> Every order is listed in{" "}
          <Link href="/account" className="link">
            your account
          </Link>
          , where you can track it without these details.
        </li>
        <li>
          <strong className="text-ink">Still stuck?</strong> Shoplane is a demo store with no support team: the{" "}
          <Link href="/help/faq" className="link">
            FAQ
          </Link>{" "}
          has answers to common questions. No real orders are shipped.
        </li>
      </ul>
    </section>
  );
}
