import Link from "next/link";
import { ChatIcon, PhoneIcon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { HELP_PAGES } from "@/lib/help";

const POPULAR = [
  { label: "Pantry Staples", href: "/c/pantry" },
  { label: "Fresh Fruits", href: "/c/fresh-fruits" },
  { label: "Skincare", href: "/c/skincare" },
  { label: "Home & Kitchen", href: "/c/home-kitchen" },
  { label: "Mobiles", href: "/c/mobiles" },
  { label: "Vegetables", href: "/c/vegetables" },
  { label: "Footwear", href: "/c/footwear" },
  { label: "Daily Essentials", href: "/c/daily-essentials" },
];

export function SiteFooter() {
  return (
    <footer className="mt-16 bg-brand text-white">
      <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr] lg:py-14">
        <div>
          <Logo tone="white" />
          <h2 className="mt-6 text-sm font-bold">Contact Us</h2>
          <ul className="mt-3 space-y-3 text-sm">
            <li className="flex gap-3">
              <ChatIcon size={20} className="mt-0.5 shrink-0" />
              <span>
                <span className="block text-white/80">Chat support</span>
                <a href="mailto:support@shoplane.example" className="font-semibold hover:underline">
                  support@shoplane.example
                </a>
              </span>
            </li>
            <li className="flex gap-3">
              <PhoneIcon size={20} className="mt-0.5 shrink-0" />
              <span>
                <span className="block text-white/80">Call us</span>
                <a href="tel:+12025550148" className="font-semibold hover:underline">
                  +1 202-555-0148
                </a>
              </span>
            </li>
          </ul>
          <h2 className="mt-6 text-sm font-bold">Download App</h2>
          <ul className="mt-3 flex flex-wrap gap-3" aria-label="Mobile apps (coming soon)">
            {["App Store", "Google Play"].map((store) => (
              <li key={store} className="rounded-lg bg-black px-3 py-1.5 leading-tight">
                <span className="block text-[10px] text-white/70">Coming soon to</span>
                <span className="text-sm font-bold">{store}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="inline-block border-b-2 border-white pb-2 text-sm font-bold">Most Popular Categories</h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            {POPULAR.map((c) => (
              <li key={c.href} className="flex items-center gap-2 before:size-1 before:rounded-full before:bg-white">
                <Link href={c.href} className="hover:underline">
                  {c.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="inline-block border-b-2 border-white pb-2 text-sm font-bold">Customer Services</h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            {HELP_PAGES.map((p) => (
              <li key={p.slug} className="flex items-center gap-2 before:size-1 before:rounded-full before:bg-white">
                <Link href={`/help/${p.slug}`} className="hover:underline">
                  {p.title}
                </Link>
              </li>
            ))}
            <li className="flex items-center gap-2 before:size-1 before:rounded-full before:bg-white">
              <Link href="/orders/track" className="hover:underline">
                Track your order
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/25">
        <p className="container-page py-5 text-center text-sm text-white/90">
          © 2026 Shoplane. A demo store: payments run in Stripe test mode and no real orders are fulfilled.
        </p>
      </div>
    </footer>
  );
}
