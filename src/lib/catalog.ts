import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { Json } from "@/lib/supabase/types";

/**
 * Public catalog reads. Everything here is cached ("use cache") and tagged
 * "catalog"; the Stripe webhook revalidates the tag after stock changes.
 * Stock shown here can be up to a minute old: cart and checkout always
 * re-check live stock before accepting a quantity or taking payment.
 */

export type Category = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  parentId: string | null;
};

export type Department = Category & { children: Category[] };

export type ProductSummary = {
  id: string;
  slug: string;
  name: string;
  brand: string | null;
  categoryId: string;
  priceCents: number;
  compareAtCents: number | null;
  rating: number;
  reviewCount: number;
  imageUrl: string | null;
  imageAlt: string;
  inStock: boolean;
};

export type Variant = {
  id: string;
  sku: string;
  name: string;
  options: Record<string, string>;
  priceCents: number;
  stock: number;
};

export type ProductDetail = Omit<ProductSummary, "imageUrl" | "imageAlt"> & {
  description: string;
  attributes: Record<string, string>;
  tags: string[];
  images: { url: string; alt: string }[];
  variants: Variant[];
  category: Category;
  department: Category | null;
};

export { SORT_OPTIONS, type SortValue } from "@/lib/sort";
import type { SortValue } from "@/lib/sort";

export type ProductQuery = {
  q?: string;
  categorySlug?: string;
  brands?: string[];
  minCents?: number;
  maxCents?: number;
  minRating?: number;
  inStock?: boolean;
  deals?: boolean;
  sort?: SortValue;
  page?: number;
  pageSize?: number;
};

export type ProductPage = {
  products: ProductSummary[];
  total: number;
  page: number;
  pageCount: number;
};

class CatalogError extends Error {}

function fail(context: string, error: { message: string }): never {
  // Log the detail for developers; callers show a generic message.
  console.error(`[catalog] ${context}:`, error.message);
  throw new CatalogError(`Could not load ${context}`);
}

function toRecord(json: Json): Record<string, string> {
  if (!json || typeof json !== "object" || Array.isArray(json)) return {};
  return Object.fromEntries(Object.entries(json).map(([k, v]) => [k, String(v ?? "")]));
}

function mapCategory(row: {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  image_url: string | null;
  parent_id: string | null;
}): Category {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    imageUrl: row.image_url,
    parentId: row.parent_id,
  };
}

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");
  const { data, error } = await createPublicClient()
    .from("categories")
    .select("id, slug, name, description, image_url, parent_id, sort_order")
    .order("sort_order");
  if (error) fail("categories", error);
  return data.map(mapCategory);
}

/** Top-level departments with their subcategories, in display order. */
export async function getDepartments(): Promise<Department[]> {
  const all = await getCategories();
  return all
    .filter((c) => !c.parentId)
    .map((d) => ({ ...d, children: all.filter((c) => c.parentId === d.id) }));
}

export async function getCategoryBySlug(slug: string) {
  const all = await getCategories();
  const category = all.find((c) => c.slug === slug);
  if (!category) return null;
  const parent = category.parentId ? (all.find((c) => c.id === category.parentId) ?? null) : null;
  const children = all.filter((c) => c.parentId === category.id);
  return { category, parent, children };
}

/** IDs to filter by: the category itself plus its subcategories. */
async function categoryIdsFor(slug: string): Promise<string[] | null> {
  const found = await getCategoryBySlug(slug);
  if (!found) return null;
  return [found.category.id, ...found.children.map((c) => c.id)];
}

export async function getProducts(query: ProductQuery): Promise<ProductPage> {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog");

  const pageSize = Math.min(Math.max(query.pageSize ?? 24, 1), 60);
  const page = Math.max(query.page ?? 1, 1);
  let categoryIds: string[] | null = null;
  if (query.categorySlug) {
    categoryIds = await categoryIdsFor(query.categorySlug);
    if (!categoryIds) return { products: [], total: 0, page, pageCount: 0 };
  }

  const { data, error } = await createPublicClient().rpc("search_products", {
    p_query: query.q?.trim() || null,
    p_category_ids: categoryIds,
    p_brands: query.brands?.length ? query.brands : null,
    p_min_cents: query.minCents ?? null,
    p_max_cents: query.maxCents ?? null,
    p_min_rating: query.minRating ?? null,
    p_in_stock: query.inStock ?? false,
    p_deals: query.deals ?? false,
    p_sort: query.sort ?? (query.q ? "relevance" : "relevance"),
    p_limit: pageSize,
    p_offset: (page - 1) * pageSize,
  });
  if (error) fail("products", error);

  const total = data[0] ? Number(data[0].total_count) : 0;
  return {
    products: data.map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      brand: r.brand,
      categoryId: r.category_id,
      priceCents: r.price_cents,
      compareAtCents: r.compare_at_cents,
      rating: Number(r.rating),
      reviewCount: r.review_count,
      imageUrl: r.image_url,
      imageAlt: r.image_alt || r.name,
      inStock: r.in_stock,
    })),
    total,
    page,
    pageCount: Math.ceil(total / pageSize),
  };
}

export async function getBrandFacets(q: string | undefined, categorySlug: string | undefined) {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog");
  let categoryIds: string[] | null = null;
  if (categorySlug) {
    categoryIds = await categoryIdsFor(categorySlug);
    if (!categoryIds) return [];
  }
  const { data, error } = await createPublicClient().rpc("search_brand_facets", {
    p_query: q?.trim() || null,
    p_category_ids: categoryIds,
  });
  if (error) fail("brands", error);
  return data.map((r) => ({ brand: r.brand, count: Number(r.product_count) }));
}

export async function getProductBySlug(slug: string): Promise<ProductDetail | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog");

  const { data, error } = await createPublicClient()
    .from("products")
    .select(
      "id, slug, name, brand, description, category_id, price_cents, compare_at_cents, rating, review_count, attributes, tags, " +
        "images:product_images(url, alt, sort_order), " +
        "variants:product_variants(id, sku, name, options, price_cents, stock, sort_order)",
    )
    .eq("slug", slug)
    .maybeSingle<{
      id: string;
      slug: string;
      name: string;
      brand: string | null;
      description: string;
      category_id: string;
      price_cents: number;
      compare_at_cents: number | null;
      rating: number;
      review_count: number;
      attributes: Json;
      tags: string[];
      images: { url: string; alt: string; sort_order: number }[];
      variants: { id: string; sku: string; name: string; options: Json; price_cents: number | null; stock: number; sort_order: number }[];
    }>();
  if (error) fail("product", error);
  if (!data) return null;

  const all = await getCategories();
  const category = all.find((c) => c.id === data.category_id);
  if (!category) return null;
  const department = category.parentId ? (all.find((c) => c.id === category.parentId) ?? null) : null;
  const variants = [...data.variants]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((v) => ({
      id: v.id,
      sku: v.sku,
      name: v.name,
      options: toRecord(v.options),
      priceCents: v.price_cents ?? data.price_cents,
      stock: v.stock,
    }));

  return {
    id: data.id,
    slug: data.slug,
    name: data.name,
    brand: data.brand,
    categoryId: data.category_id,
    priceCents: data.price_cents,
    compareAtCents: data.compare_at_cents,
    rating: Number(data.rating),
    reviewCount: data.review_count,
    inStock: variants.some((v) => v.stock > 0),
    description: data.description,
    attributes: toRecord(data.attributes),
    tags: data.tags,
    images: [...data.images].sort((a, b) => a.sort_order - b.sort_order).map(({ url, alt }) => ({ url, alt })),
    variants,
    category,
    department,
  };
}

export async function getRelatedProducts(product: { id: string; category: Category }, limit = 5) {
  const { products } = await getProducts({ categorySlug: product.category.slug, sort: "rating", pageSize: limit + 1 });
  return products.filter((p) => p.id !== product.id).slice(0, limit);
}
