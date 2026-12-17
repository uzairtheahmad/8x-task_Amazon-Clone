import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ListingSkeleton, ProductListing } from "@/components/listing/product-listing";
import { Suspense } from "react";
import { getCategories, getCategoryBySlug } from "@/lib/catalog";

// Cache Components needs at least one param to validate the route at build time.
const PLACEHOLDER = "__placeholder__";

export async function generateStaticParams() {
  const categories = await getCategories();
  return categories.length ? categories.map((c) => ({ slug: c.slug })) : [{ slug: PLACEHOLDER }];
}

export async function generateMetadata({ params }: PageProps<"/c/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const found = slug === PLACEHOLDER ? null : await getCategoryBySlug(slug);
  if (!found) return { title: "Category not found" };
  return {
    title: found.category.name,
    description: found.category.description ?? `Shop ${found.category.name} at Shoplane.`,
  };
}

export default function CategoryPage({ params, searchParams }: PageProps<"/c/[slug]">) {
  return (
    <Suspense
      fallback={
        <div className="container-page py-6">
          <div className="mb-4 h-5 w-48 animate-pulse rounded bg-surface" />
          <div className="mb-6 h-9 w-56 animate-pulse rounded bg-surface" />
          <ListingSkeleton />
        </div>
      }
    >
      <Category params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Category({ params, searchParams }: Pick<PageProps<"/c/[slug]">, "params" | "searchParams">) {
  const { slug } = await params;
  const found = slug === PLACEHOLDER ? null : await getCategoryBySlug(slug);
  if (!found) notFound();
  const { category, parent, children } = found;

  return (
    <div className="container-page py-6">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          ...(parent ? [{ label: parent.name, href: `/c/${parent.slug}` }] : []),
          { label: category.name },
        ]}
      />
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold sm:text-3xl">{category.name}</h1>
        {category.description && <p className="mt-1 text-muted">{category.description}</p>}
      </div>
      <ProductListing
        basePath={`/c/${category.slug}`}
        searchParams={searchParams}
        category={{ slug: category.slug, name: category.name, children }}
      />
    </div>
  );
}
