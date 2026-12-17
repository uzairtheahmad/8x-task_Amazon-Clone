import { SORT_OPTIONS, type ProductQuery, type SortValue } from "@/lib/catalog";

export type SearchParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const all = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);

function dollars(v: string | undefined): number | undefined {
  if (!v) return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= 1_000_000 ? Math.round(n * 100) : undefined;
}

/** Parse and sanitise listing URL params. Invalid values are ignored, never trusted. */
export function parseListingParams(sp: SearchParams) {
  const q = (first(sp.q) ?? "").trim().slice(0, 100);
  const sortRaw = first(sp.sort);
  const sort = SORT_OPTIONS.some((o) => o.value === sortRaw) ? (sortRaw as SortValue) : undefined;
  const brands = all(sp.brand)
    .map((b) => b.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 20);
  let minCents = dollars(first(sp.min));
  let maxCents = dollars(first(sp.max));
  if (minCents !== undefined && maxCents !== undefined && minCents > maxCents) [minCents, maxCents] = [maxCents, minCents];
  const ratingRaw = Number(first(sp.rating));
  const minRating = [1, 2, 3, 4].includes(ratingRaw) ? ratingRaw : undefined;
  const pageRaw = Number(first(sp.page));
  const page = Number.isInteger(pageRaw) && pageRaw > 0 && pageRaw < 1000 ? pageRaw : 1;
  const category = (first(sp.category) ?? "").trim();

  const query: ProductQuery = {
    q: q || undefined,
    brands,
    minCents,
    maxCents,
    minRating,
    inStock: first(sp.stock) === "1",
    deals: first(sp.deals) === "1",
    sort: sort ?? (q ? "relevance" : "relevance"),
    page,
    pageSize: 24,
  };
  return { query, q, category: /^[a-z0-9-]{1,60}$/.test(category) ? category : undefined, sortChosen: sort };
}

/** Rebuild a URL from the current params with some keys changed (undefined removes). */
export function withParams(path: string, sp: SearchParams, changes: Record<string, string | string[] | undefined>) {
  const out = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    if (k in changes) continue;
    for (const val of all(v)) out.append(k, val);
  }
  for (const [k, v] of Object.entries(changes)) {
    for (const val of all(v)) out.append(k, val);
  }
  const s = out.toString();
  return s ? `${path}?${s}` : path;
}
