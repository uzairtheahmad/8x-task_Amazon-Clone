import type { Metadata } from "next";
import Link from "next/link";
import { TrackOrderForm } from "@/components/account/track-order-form";

export const metadata: Metadata = { title: "Track your order" };

export default function TrackOrderPage() {
  return (
    <div className="container-page max-w-3xl py-10">
      <h1 className="text-2xl font-extrabold sm:text-3xl">Track your order</h1>
      <p className="mt-2 mb-6 text-muted">
        Checked out as a guest? Enter your order number and the email you used. Signed-in customers can see every order in{" "}
        <Link href="/account" className="link">
          your account
        </Link>
        .
      </p>
      <TrackOrderForm />
    </div>
  );
}
