import Image from "next/image";
import Link from "next/link";
import { Price } from "@/components/price";
import { Rating } from "@/components/rating";
import { discountPercent, formatPrice } from "@/lib/money";
import type { ProductSummary } from "@/lib/catalog";

/** Product card from the design: grey image well, % OFF corner badge, price, savings line. */
export function ProductCard({ product, priority = false }: { product: ProductSummary; priority?: boolean }) {
  const off = discountPercent(product.priceCents, product.compareAtCents);
  const saving = product.compareAtCents ? product.compareAtCents - product.priceCents : 0;
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white transition duration-200 hover:-translate-y-1 hover:border-brand hover:shadow-[0_10px_30px_-12px_rgba(0,142,204,0.45)] focus-within:border-brand">
      <div className="relative aspect-[4/3.4] bg-surface">
        {product.imageUrl && (
          <Image
            src={product.imageUrl}
            alt={product.imageAlt}
            fill
            priority={priority}
            sizes="(min-width: 1024px) 230px, (min-width: 640px) 33vw, 50vw"
            className="object-cover mix-blend-multiply transition duration-300 group-hover:scale-[1.03]"
          />
        )}
        {off > 0 && (
          <span className="absolute top-0 right-0 flex h-12 w-11 flex-col items-center justify-center rounded-bl-xl bg-brand text-center text-[11px] leading-tight font-bold text-white">
            {off}%<span className="font-semibold">OFF</span>
          </span>
        )}
        {!product.inStock && (
          <span className="absolute bottom-2 left-2 rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold text-danger shadow-sm">
            Out of stock
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <h3 className="line-clamp-2 text-sm font-semibold text-ink transition-colors group-hover:text-brand">
          <Link href={`/p/${product.slug}`} className="after:absolute after:inset-0 focus:outline-none">
            {product.name}
          </Link>
        </h3>
        <div className="mt-1">
          <Rating value={product.rating} count={product.reviewCount} size={12} />
        </div>
        <div className="mt-2 border-b border-line pb-2">
          <Price cents={product.priceCents} compareAtCents={product.compareAtCents} />
        </div>
        <p className="mt-2 text-sm font-semibold text-save">
          {saving > 0 ? `Save - ${formatPrice(saving)}` : product.inStock ? "In stock" : "Currently unavailable"}
        </p>
      </div>
    </article>
  );
}

export function ProductGrid({ products, className = "" }: { products: ProductSummary[]; className?: string }) {
  return (
    <ul className={`grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 ${className}`}>
      {products.map((p, i) => (
        <li key={p.id}>
          <ProductCard product={p} priority={i < 4} />
        </li>
      ))}
    </ul>
  );
}
