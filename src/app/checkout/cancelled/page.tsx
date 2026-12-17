import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Payment cancelled", robots: { index: false } };

export default function CancelledPage({ searchParams }: PageProps<"/checkout/cancelled">) {
  return (
    <div className="container-page max-w-2xl py-16 text-center">
      <h1 className="text-3xl font-extrabold">Payment cancelled</h1>
      <Suspense fallback={<p className="mt-3 text-muted">You left the payment page before paying.</p>}>
        <Details searchParams={searchParams} />
      </Suspense>
      <p className="mt-2 text-muted">You have not been charged, and everything is still in your cart.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/checkout" className="btn-primary">
          Try checkout again
        </Link>
        <Link href="/cart" className="btn-secondary">
          Review cart
        </Link>
      </div>
    </div>
  );
}

async function Details({ searchParams }: { searchParams: PageProps<"/checkout/cancelled">["searchParams"] }) {
  const raw = (await searchParams).order;
  const order = typeof raw === "string" && /^SL-\d{6,}$/.test(raw) ? raw : null;
  return (
    <p className="mt-3 text-muted">
      You left the payment page before paying{order ? <>, so order <strong className="text-ink">{order}</strong> has been cancelled</> : ""}.
    </p>
  );
}
