import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ProductListing } from "@/components/listing/product-listing";

export const metadata: Metadata = {
  title: "Search products",
  description: "Search Shoplane's catalogue of electronics, home, fashion, beauty and groceries.",
};

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <div className="container-page py-6">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Search" }]} />
      <Suspense fallback={<h1 className="mb-6 text-2xl font-extrabold sm:text-3xl">Search</h1>}>
        <SearchHeading searchParams={searchParams} />
      </Suspense>
      <ProductListing basePath="/search" searchParams={searchParams} />
    </div>
  );
}

async function SearchHeading({ searchParams }: { searchParams: PageProps<"/search">["searchParams"] }) {
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : raw)?.trim().slice(0, 100);
  return (
    <h1 className="mb-6 text-2xl font-extrabold break-words sm:text-3xl">
      {q ? <>Results for &ldquo;{q}&rdquo;</> : "All products"}
    </h1>
  );
}
