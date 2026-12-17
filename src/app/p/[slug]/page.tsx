import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { PackageIcon, TruckIcon } from "@/components/icons";
import { Price } from "@/components/price";
import { ProductCard } from "@/components/product-card";
import { Gallery } from "@/components/product/gallery";
import { PurchasePanel } from "@/components/product/purchase-panel";
import { Rating } from "@/components/rating";
import { SectionHeading } from "@/components/section-heading";
import { getProductBySlug, getProducts, getRelatedProducts } from "@/lib/catalog";
import { discountPercent, formatPrice } from "@/lib/money";
import { FREE_SHIPPING_THRESHOLD_CENTS } from "@/lib/shipping";

// Cache Components needs at least one param to validate the route at build time.
const PLACEHOLDER = "__placeholder__";

export async function generateStaticParams() {
  const { products } = await getProducts({ pageSize: 60 });
  return products.length ? products.map((p) => ({ slug: p.slug })) : [{ slug: PLACEHOLDER }];
}

async function load(slug: string) {
  return slug === PLACEHOLDER ? null : getProductBySlug(slug);
}

export async function generateMetadata({ params }: PageProps<"/p/[slug]">): Promise<Metadata> {
  const product = await load((await params).slug);
  if (!product) return { title: "Product not found" };
  const description = product.description.slice(0, 155);
  return {
    title: product.name,
    description,
    openGraph: { title: product.name, description, images: product.images[0] ? [product.images[0].url] : undefined },
  };
}

export default function ProductPage({ params }: PageProps<"/p/[slug]">) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <Product params={params} />
    </Suspense>
  );
}

function ProductSkeleton() {
  return (
    <div className="container-page py-6" aria-busy="true" aria-label="Loading product">
      <div className="mb-4 h-5 w-64 animate-pulse rounded bg-surface" />
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <div className="aspect-square animate-pulse rounded-2xl bg-surface" />
        <div className="space-y-4">
          <div className="h-8 w-3/4 animate-pulse rounded bg-surface" />
          <div className="h-6 w-40 animate-pulse rounded bg-surface" />
          <div className="h-24 animate-pulse rounded bg-surface" />
          <div className="h-12 w-60 animate-pulse rounded bg-surface" />
        </div>
      </div>
    </div>
  );
}

async function Product({ params }: { params: PageProps<"/p/[slug]">["params"] }) {
  const product = await load((await params).slug);
  if (!product) notFound();
  const related = await getRelatedProducts(product);
  const off = discountPercent(product.priceCents, product.compareAtCents);
  const saving = product.compareAtCents ? product.compareAtCents - product.priceCents : 0;
  const optionLabel = Object.keys(product.variants[0]?.options ?? {})[0] ?? "Option";
  const specs = Object.entries(product.attributes);

  return (
    <div className="container-page py-6">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          ...(product.department ? [{ label: product.department.name, href: `/c/${product.department.slug}` }] : []),
          { label: product.category.name, href: `/c/${product.category.slug}` },
          { label: product.name },
        ]}
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12">
        <Gallery images={product.images} name={product.name} badge={off || undefined} />

        <div>
          {product.brand && (
            <p className="text-sm font-bold tracking-wide text-brand uppercase">{product.brand}</p>
          )}
          <h1 className="mt-1 text-2xl leading-tight font-extrabold sm:text-3xl">{product.name}</h1>
          <div className="mt-2">
            <Rating value={product.rating} count={product.reviewCount} size={16} />
          </div>

          <div className="mt-5 border-y border-line py-5">
            <Price cents={product.priceCents} compareAtCents={product.compareAtCents} size="lg" />
            {saving > 0 && (
              <p className="mt-1 text-sm font-bold text-save">
                You save {formatPrice(saving)} ({off}%)
              </p>
            )}
            {product.variants.some((v) => v.priceCents !== product.priceCents) && (
              <p className="mt-1 text-xs text-muted">Price may vary by option.</p>
            )}
          </div>

          <div className="mt-5">
            <PurchasePanel variants={product.variants} optionLabel={optionLabel} />
          </div>

          <ul className="mt-6 space-y-3 rounded-2xl bg-sky p-4 text-sm">
            <li className="flex gap-3">
              <TruckIcon className="shrink-0 text-brand" />
              <span>
                <strong>Free standard delivery</strong> on orders over {formatPrice(FREE_SHIPPING_THRESHOLD_CENTS)}. Express delivery available at checkout.
              </span>
            </li>
            <li className="flex gap-3">
              <PackageIcon className="shrink-0 text-brand" />
              <span>Category: {product.category.name}</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="mt-12 grid gap-10 lg:grid-cols-2">
        <section aria-labelledby="about-heading">
          <h2 id="about-heading" className="text-xl font-bold">About this item</h2>
          <p className="mt-3 leading-relaxed text-muted">{product.description}</p>
        </section>
        {specs.length > 0 && (
          <section aria-labelledby="specs-heading">
            <h2 id="specs-heading" className="text-xl font-bold">Specifications</h2>
            <table className="mt-3 w-full overflow-hidden rounded-xl text-sm">
              <tbody>
                {specs.map(([k, v]) => (
                  <tr key={k} className="border-b border-line last:border-0">
                    <th scope="row" className="w-2/5 bg-surface px-4 py-3 text-left font-semibold">{k}</th>
                    <td className="px-4 py-3 text-muted">{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </div>

      {related.length > 0 && (
        <section aria-labelledby="related-heading" className="mt-14">
          <SectionHeading id="related-heading" lead="More in" highlight={product.category.name} href={`/c/${product.category.slug}`} />
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
            {related.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
