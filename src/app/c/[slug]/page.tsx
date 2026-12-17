import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ProductListing } from "@/components/listing/product-listing";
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

export default async function CategoryPage({ params, searchParams }: PageProps<"/c/[slug]">) {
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
