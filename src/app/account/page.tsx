import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { signOut } from "@/app/account/actions";
import { ProfileForm } from "@/components/account/auth-forms";
import { PackageIcon } from "@/components/icons";
import { formatDate } from "@/components/orders/order-details";
import { OrderStatusBadge } from "@/components/orders/order-status";
import { Notice } from "@/components/ui/notice";
import { getUser } from "@/lib/auth";
import { formatPrice } from "@/lib/money";
import { listMyOrders } from "@/lib/orders";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

export default function AccountPage({ searchParams }: PageProps<"/account">) {
  return (
    <div className="container-page max-w-4xl py-8">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface" aria-busy="true" aria-label="Loading your account" />}>
        <Account searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Account({ searchParams }: { searchParams: PageProps<"/account">["searchParams"] }) {
  const user = await getUser();
  if (!user) redirect("/account/sign-in?next=/account");
  const { notice } = await searchParams;

  const supabase = await createClient();
  const [{ data: profile }, ordersResult] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
    listMyOrders().then(
      (orders) => ({ orders, failed: false }),
      () => ({ orders: [], failed: true }),
    ),
  ]);
  const orders = ordersResult.orders;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold sm:text-3xl">Your account</h1>
          <p className="text-muted">{user.email}</p>
        </div>
        <form action={signOut}>
          <button type="submit" className="btn-secondary">
            Sign out
          </button>
        </form>
      </div>

      {notice === "password-updated" && <Notice tone="success" title="Your password has been updated." live />}

      <section aria-labelledby="profile-heading" className="card p-5 sm:p-6">
        <h2 id="profile-heading" className="mb-4 text-lg font-bold">Profile</h2>
        <ProfileForm name={profile?.full_name ?? ""} />
        <p className="mt-4 text-sm">
          <Link href="/account/forgot-password" className="link">
            Change password
          </Link>
        </p>
      </section>

      <section aria-labelledby="orders-heading">
        <h2 id="orders-heading" className="mb-4 text-lg font-bold">Order history</h2>
        {ordersResult.failed ? (
          <Notice tone="error" title="We couldn't load your orders">Please refresh the page in a moment.</Notice>
        ) : orders.length === 0 ? (
          <div className="card flex flex-col items-center px-6 py-12 text-center">
            <PackageIcon size={32} className="text-brand" />
            <p className="mt-3 font-bold">No orders yet</p>
            <p className="mt-1 text-sm text-muted">When you place an order while signed in, it will appear here.</p>
            <Link href="/" className="btn-primary mt-5">
              Start shopping
            </Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {orders.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/account/orders/${o.orderNumber}`}
                  className="card flex flex-wrap items-center gap-x-6 gap-y-2 p-4 hover:border-brand sm:p-5"
                >
                  <span className="min-w-32">
                    <span className="block text-xs text-muted">Order</span>
                    <span className="font-bold">{o.orderNumber}</span>
                  </span>
                  <span className="min-w-40 text-sm text-muted">{formatDate(o.createdAt)}</span>
                  <span className="text-sm text-muted">
                    {o.items.reduce((n, i) => n + i.quantity, 0)} item{o.items.reduce((n, i) => n + i.quantity, 0) === 1 ? "" : "s"}
                  </span>
                  <span className="ml-auto flex items-center gap-4">
                    <OrderStatusBadge order={o} />
                    <span className="font-bold">{formatPrice(o.totalCents)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
