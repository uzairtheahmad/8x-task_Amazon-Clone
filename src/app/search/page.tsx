import type { Metadata } from "next";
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
      <h1 className="mb-6 text-2xl font-extrabold sm:text-3xl">All products</h1>
      <ProductListing basePath="/search" searchParams={searchParams} />
    </div>
  );
}
