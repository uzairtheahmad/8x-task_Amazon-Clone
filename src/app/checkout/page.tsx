import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { Notice } from "@/components/ui/notice";
import { getUser } from "@/lib/auth";
import { getCart } from "@/lib/cart";
import { DEMO_EMAIL, isGuestEmail } from "@/lib/demo-auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default function CheckoutPage() {
  return (
    <div className="container-page py-8">
      <h1 className="mb-6 text-2xl font-extrabold sm:text-3xl">Checkout</h1>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface" aria-busy="true" aria-label="Loading checkout" />}>
        <Checkout />
      </Suspense>
    </div>
  );
}

async function Checkout() {
  let cart, user;
  try {
    [cart, user] = await Promise.all([getCart(), getUser()]);
  } catch {
    return (
      <Notice tone="error" title="Checkout is temporarily unavailable">
        Please refresh the page in a moment. Your cart is still saved.
      </Notice>
    );
  }
  // Orders are placed from an account (a demo or guest test sign-in works too).
  if (!user) redirect("/account/sign-in?next=/checkout");
  if (cart.lines.length === 0) redirect("/cart");
  if (cart.hasIssues) {
    return (
      <Notice tone="error" title="Your cart needs attention before checkout">
        Some items changed in stock or price. <Link href="/cart">Review your cart</Link>.
      </Notice>
    );
  }

  let name = "";
  if (user) {
    const supabase = await createClient();
    const { data } = await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
    name = data?.full_name ?? "";
  }

  const email = user.email?.toLowerCase();
  return (
    <>
      {email === DEMO_EMAIL && (
        <div className="mb-6">
          <Notice tone="info" title="You're using the shared demo account (demo only)">
            Everyone testing Shoplane can sign in to this account and see its orders, so use a made-up name and address. Payment
            is Stripe test mode: use card 4242 4242 4242 4242 and nothing is charged.
          </Notice>
        </div>
      )}
      {isGuestEmail(email) && (
        <div className="mb-6">
          <Notice tone="info" title="You're using a guest test account (demo only)">
            Orders placed here appear in this account and can be tracked from it. Payment is Stripe test mode: use card 4242 4242
            4242 4242 and nothing is charged.
          </Notice>
        </div>
      )}
      <CheckoutForm
        lines={cart.lines.map((l) => ({
          variantId: l.variantId,
          name: l.name,
          variantName: l.variantName,
          quantity: l.quantity,
          lineTotalCents: l.lineTotalCents,
          imageUrl: l.imageUrl,
        }))}
        itemCount={cart.itemCount}
        subtotalCents={cart.subtotalCents}
        defaults={{ email: user?.email ?? "", name }}
        signedIn={!!user}
      />
    </>
  );
}
