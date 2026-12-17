import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ProductListing } from "@/components/listing/product-listing";
import { parseListingParams, type SearchParams } from "@/lib/listing-params";

/** What this view is, from the URL alone, so refresh, share and back/forward all agree. */
function describeView(sp: SearchParams) {
  const { q, query } = parseListingParams(sp);
  const offers = !!query.deals;
  if (offers && q) return { title: `Offers matching “${q}”`, crumb: "Offers", offers };
  if (offers) return { title: "All offers", crumb: "Offers", offers };
  if (q) return { title: `Results for “${q}”`, crumb: "Search", offers };
  return { title: "All products", crumb: "Search", offers };
}

export async function generateMetadata({ searchParams }: PageProps<"/search">): Promise<Metadata> {
  const view = describeView(await searchParams);
  return {
    title: view.offers && view.title === "All offers" ? "Offers" : view.title,
    description: view.offers
      ? "Products on sale at Shoplane, across electronics, home, fashion, beauty and groceries."
      : "Search Shoplane's catalogue of electronics, home, fashion, beauty and groceries.",
  };
}

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <div className="container-page py-6">
      <Suspense
        fallback={
          <>
            <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Search" }]} />
            <h1 className="mb-6 text-2xl font-extrabold sm:text-3xl">Search</h1>
          </>
        }
      >
        <SearchHeading searchParams={searchParams} />
      </Suspense>
      <ProductListing basePath="/search" searchParams={searchParams} />
    </div>
  );
}

async function SearchHeading({ searchParams }: { searchParams: PageProps<"/search">["searchParams"] }) {
  const view = describeView(await searchParams);
  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: view.crumb }]} />
      <h1 className="mb-6 text-2xl font-extrabold break-words sm:text-3xl">{view.title}</h1>
    </>
  );
}
