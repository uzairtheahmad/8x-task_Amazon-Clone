import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, CloseIcon } from "@/components/icons";
import { Filters } from "@/components/listing/filters";
import { SortSelect } from "@/components/listing/sort-select";
import { ProductGrid } from "@/components/product-card";
import { Notice } from "@/components/ui/notice";
import { getBrandFacets, getDepartments, getProducts, type Category } from "@/lib/catalog";
import { parseListingParams, withParams, type SearchParams } from "@/lib/listing-params";

type Props = {
  basePath: string;
  searchParams: Promise<SearchParams>;
  /** Fixed category (category pages). Search pages take ?category= instead. */
  category?: { slug: string; name: string; children: Category[] };
};

export function ListingSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-[240px_1fr]" aria-busy="true" aria-label="Loading products">
      <div className="hidden space-y-3 lg:block">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-6 animate-pulse rounded bg-surface" />
        ))}
      </div>
      <div>
        <div className="mb-5 h-10 w-64 animate-pulse rounded bg-surface" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="aspect-[3/4.4] animate-pulse rounded-2xl bg-surface" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function ProductListing(props: Props) {
  return (
    <Suspense fallback={<ListingSkeleton />}>
      <ListingResults {...props} />
    </Suspense>
  );
}

async function ListingResults({ basePath, searchParams, category }: Props) {
  const sp = await searchParams;
  const { query, q, category: categoryParam, sortChosen } = parseListingParams(sp);
  const categorySlug = category?.slug ?? categoryParam;

  let page, brands, departments;
  try {
    [page, brands, departments] = await Promise.all([
      getProducts({ ...query, categorySlug }),
      getBrandFacets(q || undefined, categorySlug),
      getDepartments(),
    ]);
  } catch {
    return (
      <Notice tone="error" title="We couldn't load products">
        Something went wrong on our side. Please refresh the page or try again in a moment.
      </Notice>
    );
  }

  const keep = q ? { q } : {};
  const clearHref = withParams(basePath, keep, {});
  const from = page.total === 0 ? 0 : (page.page - 1) * (query.pageSize ?? 24) + 1;
  const to = Math.min(page.page * (query.pageSize ?? 24), page.total);

  const chips: { label: string; href: string }[] = [];
  for (const b of query.brands ?? []) {
    chips.push({ label: b, href: withParams(basePath, sp, { brand: (query.brands ?? []).filter((x) => x !== b), page: undefined }) });
  }
  if (categoryParam && !category) {
    const name = departments.flatMap((d) => [d, ...d.children]).find((c) => c.slug === categoryParam)?.name ?? categoryParam;
    chips.push({ label: name, href: withParams(basePath, sp, { category: undefined, page: undefined }) });
  }
  if (query.minCents !== undefined || query.maxCents !== undefined) {
    const label = `$${(query.minCents ?? 0) / 100} – ${query.maxCents !== undefined ? `$${query.maxCents / 100}` : "any"}`;
    chips.push({ label, href: withParams(basePath, sp, { min: undefined, max: undefined, page: undefined }) });
  }
  if (query.minRating) chips.push({ label: `${query.minRating}★ & up`, href: withParams(basePath, sp, { rating: undefined, page: undefined }) });
  if (query.inStock) chips.push({ label: "In stock", href: withParams(basePath, sp, { stock: undefined, page: undefined }) });
  if (query.deals) chips.push({ label: "On sale", href: withParams(basePath, sp, { deals: undefined, page: undefined }) });

  return (
    <div className="grid gap-6 lg:grid-cols-[240px_1fr] lg:gap-8">
      <aside aria-label="Filters">
        <Filters
          action={basePath}
          q={q}
          sort={sortChosen}
          categoryParam={categoryParam}
          categoryOptions={category ? undefined : departments}
          subcategories={category?.children}
          brands={brands}
          selected={{
            brands: query.brands ?? [],
            min: query.minCents !== undefined ? String(query.minCents / 100) : undefined,
            max: query.maxCents !== undefined ? String(query.maxCents / 100) : undefined,
            rating: query.minRating,
            inStock: !!query.inStock,
            deals: !!query.deals,
          }}
          clearHref={clearHref}
        />
      </aside>

      <section aria-labelledby="results-heading" className="min-w-0">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p id="results-heading" className="text-sm text-muted" role="status">
            {page.total === 0 ? (
              "No results"
            ) : (
              <>
                Showing <strong className="text-ink">{from}–{to}</strong> of <strong className="text-ink">{page.total}</strong>{" "}
                {page.total === 1 ? "result" : "results"}
                {q && (
                  <>
                    {" "}for <strong className="text-ink">&ldquo;{q}&rdquo;</strong>
                  </>
                )}
              </>
            )}
          </p>
          <SortSelect />
        </div>

        {chips.length > 0 && (
          <ul className="mb-5 flex flex-wrap gap-2" aria-label="Active filters">
            {chips.map((c) => (
              <li key={c.label}>
                <Link
                  href={c.href}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-brand/40 bg-brand-soft px-3 text-sm font-semibold text-brand hover:border-brand"
                >
                  {c.label}
                  <CloseIcon size={14} />
                  <span className="sr-only">Remove filter</span>
                </Link>
              </li>
            ))}
            <li>
              <Link href={clearHref} className="inline-flex min-h-9 items-center px-2 text-sm font-semibold text-muted hover:text-brand">
                Clear all
              </Link>
            </li>
          </ul>
        )}

        {page.total === 0 ? (
          <div className="card px-6 py-12 text-center">
            <p className="text-lg font-bold">
              {q ? <>No products match &ldquo;{q}&rdquo;{chips.length ? " with these filters" : ""}.</> : "No products match these filters."}
            </p>
            <p className="mt-2 text-sm text-muted">
              {chips.length ? "Try removing a filter, " : "Try "}checking the spelling, or using a more general word like &ldquo;phone&rdquo; or &ldquo;sofa&rdquo;.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {chips.length > 0 && (
                <Link href={clearHref} className="btn-primary">
                  Clear filters
                </Link>
              )}
              <Link href="/search" className="btn-secondary">
                Browse all products
              </Link>
            </div>
          </div>
        ) : (
          <ProductGrid products={page.products} />
        )}

        {page.pageCount > 1 && (
          <nav aria-label="Pagination" className="mt-8 flex items-center justify-center gap-2">
            {page.page > 1 ? (
              <Link href={withParams(basePath, sp, { page: String(page.page - 1) })} className="btn-secondary px-3" aria-label="Previous page">
                <ChevronLeft size={18} />
              </Link>
            ) : null}
            {Array.from({ length: page.pageCount }, (_, i) => i + 1).map((n) => (
              <Link
                key={n}
                href={withParams(basePath, sp, { page: n === 1 ? undefined : String(n) })}
                aria-current={n === page.page ? "page" : undefined}
                className={n === page.page ? "btn-primary min-w-11 px-3" : "btn-secondary min-w-11 px-3"}
              >
                <span className="sr-only">Page </span>
                {n}
              </Link>
            ))}
            {page.page < page.pageCount ? (
              <Link href={withParams(basePath, sp, { page: String(page.page + 1) })} className="btn-secondary px-3" aria-label="Next page">
                <ChevronRight size={18} />
              </Link>
            ) : null}
          </nav>
        )}
      </section>
    </div>
  );
}
