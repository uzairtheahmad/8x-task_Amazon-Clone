import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CartLineRow } from "@/components/cart/cart-line";
import { OrderSummary } from "@/components/cart/order-summary";
import { CartIcon, LockIcon } from "@/components/icons";
import { Notice } from "@/components/ui/notice";
import { getUser } from "@/lib/auth";
import { getCart } from "@/lib/cart";
import { demoSignInEnabled } from "@/lib/demo-auth";
import { formatPrice } from "@/lib/money";
import { FREE_SHIPPING_THRESHOLD_CENTS, SHIPPING_METHODS, shippingCents } from "@/lib/shipping";

export const metadata: Metadata = { title: "Your cart", robots: { index: false } };

export default function CartPage() {
  return (
    <div className="container-page py-8">
      <h1 className="mb-6 text-2xl font-extrabold sm:text-3xl">Your cart</h1>
      <Suspense fallback={<CartSkeleton />}>
        <CartContents />
      </Suspense>
    </div>
  );
}

function CartSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]" aria-busy="true" aria-label="Loading your cart">
      <div className="space-y-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl bg-surface" />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-2xl bg-surface" />
    </div>
  );
}

async function CartContents() {
  let cart, user;
  try {
    [cart, user] = await Promise.all([getCart(), getUser()]);
  } catch {
    return (
      <Notice tone="error" title="We couldn't load your cart">
        Your items are still saved. Please refresh the page in a moment.
      </Notice>
    );
  }

  if (cart.lines.length === 0) {
    return (
      <div className="card flex flex-col items-center px-6 py-16 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-sky text-brand">
          <CartIcon size={30} />
        </span>
        <h2 className="mt-4 text-xl font-bold">Your cart is empty</h2>
        <p className="mt-2 max-w-sm text-muted">Find something you love: phones, home essentials, fresh groceries and more.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn-primary">
            Start shopping
          </Link>
          <Link href="/search?deals=1" className="btn-secondary">
            See today&apos;s offers
          </Link>
        </div>
      </div>
    );
  }

  const standard = shippingCents("standard", cart.subtotalCents);
  const toFree = FREE_SHIPPING_THRESHOLD_CENTS - cart.subtotalCents;

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_360px]">
      <section aria-labelledby="cart-items-heading">
        <h2 id="cart-items-heading" className="sr-only">
          Items in your cart
        </h2>
        {cart.hasIssues && (
          <div className="mb-4">
            <Notice tone="error" title="Some items need your attention">
              Stock has changed since you added these items. Review the highlighted lines before checking out.
            </Notice>
          </div>
        )}
        {toFree > 0 && (
          <p className="mb-2 rounded-xl bg-sky px-4 py-3 text-sm">
            Add <strong>{formatPrice(toFree)}</strong> more to get <strong>free standard delivery</strong>.
          </p>
        )}
        <ul className="divide-y divide-line border-b border-line">
          {cart.lines.map((line) => (
            <CartLineRow key={line.variantId} line={line} />
          ))}
        </ul>
        <Link href="/" className="link mt-3 inline-block py-1 text-sm">
          ← Continue shopping
        </Link>
      </section>

      <aside className="lg:sticky lg:top-4">
        <OrderSummary
          itemCount={cart.itemCount}
          subtotalCents={cart.subtotalCents}
          shipping={{
            label: "Estimated shipping",
            cents: standard,
            hint: `${SHIPPING_METHODS.standard.label}; express available at checkout`,
          }}
          totalCents={cart.subtotalCents + standard}
          totalLabel="Estimated total"
          note="Estimates use standard delivery. The exact total is confirmed on the checkout page before you pay. This demo store doesn't charge tax."
        >
          {cart.hasIssues || cart.itemCount === 0 ? (
            <button type="button" className="btn-primary w-full" disabled>
              Fix cart issues to check out
            </button>
          ) : (
            <>
              <Link href="/checkout" className="btn-primary w-full">
                <LockIcon size={18} />
                {user ? "Proceed to checkout" : "Sign in to check out"}
              </Link>
              {!user && (
                <p className="mt-2 text-center text-xs text-muted">
                  Orders are placed from an account, and your cart is kept when you sign in.
                  {demoSignInEnabled() && " Just testing? The sign-in page has a one-click demo sign-in (demo only)."}
                </p>
              )}
            </>
          )}
        </OrderSummary>
      </aside>
    </div>
  );
}
