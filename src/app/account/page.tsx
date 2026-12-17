import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { signOut } from "@/app/account/actions";
import { ProfileForm } from "@/components/account/auth-forms";
import { ChevronRight, PackageIcon, TruckIcon } from "@/components/icons";
import { formatDate } from "@/components/orders/order-details";
import { OrderStatusBadge } from "@/components/orders/order-status";
import { Notice } from "@/components/ui/notice";
import { getUser } from "@/lib/auth";
import { DEMO_EMAIL, isGuestEmail } from "@/lib/demo-auth";
import { formatPrice } from "@/lib/money";
import { listMyOrders } from "@/lib/orders";
import { buildTracking } from "@/lib/tracking";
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
  const isTestAccount = user.email === DEMO_EMAIL || isGuestEmail(user.email);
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
  // After the request-time reads above, so this is the time of the request.
  const now = new Date();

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
        {isTestAccount ? (
          <p className="mt-4 text-sm text-muted">
            You&apos;re using a one-click test account, so there&apos;s no password to manage.
          </p>
        ) : (
          <p className="mt-4 text-sm">
            <Link href="/account/forgot-password" className="link">
              Change password
            </Link>
          </p>
        )}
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
            {orders.map((o, index) => {
              const t = buildTracking(o, now);
              return (
              <li key={o.id} className="animate-fade-up" style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}>
                <Link
                  href={`/account/orders/${o.orderNumber}`}
                  className="card group flex flex-wrap items-center gap-x-6 gap-y-2 p-4 transition hover:-translate-y-0.5 hover:border-brand hover:shadow-md sm:p-5"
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
                  {t.kind === "journey" && (
                    <span className="flex w-full items-center gap-2 border-t border-line pt-3 text-sm">
                      <TruckIcon size={18} className="text-brand" />
                      <span className="font-semibold">{t.stages[t.currentIndex].label}</span>
                      <span className="hidden h-1.5 flex-1 overflow-hidden rounded-full bg-surface sm:block" aria-hidden="true">
                        <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.round(t.progress * 100)}%` }} />
                      </span>
                      <span className="ml-auto inline-flex items-center gap-1 font-semibold text-brand sm:ml-0">
                        Track order
                        <ChevronRight size={16} className="transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </span>
                  )}
                </Link>
              </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
