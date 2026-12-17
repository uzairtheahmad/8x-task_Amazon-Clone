import type { Metadata, Viewport } from "next";
import { Mulish } from "next/font/google";
import { SiteHeader } from "@/components/header/site-header";
import { SiteFooter } from "@/components/site-footer";
import "./globals.css";

const mulish = Mulish({ variable: "--font-mulish", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: "Shoplane: everyday essentials, electronics and more", template: "%s | Shoplane" },
  description:
    "Shop phones, wearables, home, fashion, beauty and fresh groceries at Shoplane. Free delivery on orders over $50.",
  openGraph: { siteName: "Shoplane", type: "website" },
};

export const viewport: Viewport = { themeColor: "#008ecc" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${mulish.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col font-sans">
        <a
          href="#main"
          className="sr-only z-50 rounded-lg bg-brand px-4 py-2 font-bold text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
