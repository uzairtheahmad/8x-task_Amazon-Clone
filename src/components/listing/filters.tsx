import Link from "next/link";
import { FilterPanel } from "@/components/listing/filter-panel";
import type { Category } from "@/lib/catalog";

type Props = {
  action: string;
  q: string;
  sort?: string;
  categoryParam?: string; // search page: the chosen category filter
  categoryOptions?: Category[]; // search page: departments to filter by
  subcategories?: Category[]; // category page: links to drill down
  brands: { brand: string; count: number }[];
  selected: {
    brands: string[];
    min?: string;
    max?: string;
    rating?: number;
    inStock: boolean;
    deals: boolean;
  };
  clearHref: string;
};

/**
 * Filter panel as a plain GET form: works without JavaScript, and the hidden
 * fields carry the search query and sort so applying filters never loses them.
 */
export function Filters(props: Props) {
  const { selected } = props;
  const form = (
    // Keyed on the current filters: the inputs are uncontrolled (so the form works without
    // JavaScript), and remounting keeps them in step with the URL after back/forward or
    // removing a filter chip.
    <form key={JSON.stringify([props.q, props.sort, props.categoryParam, selected])} action={props.action} method="get" className="space-y-6">
      {props.q && <input type="hidden" name="q" value={props.q} />}
      {props.sort && <input type="hidden" name="sort" value={props.sort} />}

      {props.subcategories && props.subcategories.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-sm font-bold">Category</legend>
          <ul className="space-y-1 text-sm">
            {props.subcategories.map((c) => (
              <li key={c.id}>
                <Link href={`/c/${c.slug}`} className="flex min-h-9 items-center text-ink hover:text-brand">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </fieldset>
      )}

      {props.categoryOptions && (
        <div>
          <label htmlFor="filter-category" className="mb-2 block text-sm font-bold">
            Department
          </label>
          <select id="filter-category" name="category" defaultValue={props.categoryParam ?? ""} className="input">
            <option value="">All departments</option>
            {props.categoryOptions.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {props.brands.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-sm font-bold">Brand</legend>
          <ul className="max-h-60 space-y-1 overflow-y-auto pr-1">
            {props.brands.map((b) => (
              <li key={b.brand}>
                <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm">
                  <input
                    type="checkbox"
                    name="brand"
                    value={b.brand}
                    defaultChecked={selected.brands.includes(b.brand)}
                    className="size-4 accent-brand"
                  />
                  <span className="flex-1">{b.brand}</span>
                  <span className="text-xs text-muted">{b.count}</span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}

      <fieldset>
        <legend className="mb-2 text-sm font-bold">Price (USD)</legend>
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="filter-min">Minimum price</label>
          <input id="filter-min" name="min" type="number" inputMode="decimal" min={0} step="1" placeholder="Min" defaultValue={selected.min} className="input" />
          <span aria-hidden="true" className="text-muted">to</span>
          <label className="sr-only" htmlFor="filter-max">Maximum price</label>
          <input id="filter-max" name="max" type="number" inputMode="decimal" min={0} step="1" placeholder="Max" defaultValue={selected.max} className="input" />
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-bold">Customer rating</legend>
        <ul className="space-y-1 text-sm">
          {[0, 4, 3].map((r) => (
            <li key={r}>
              <label className="flex min-h-9 cursor-pointer items-center gap-2.5">
                <input type="radio" name="rating" value={r || ""} defaultChecked={(selected.rating ?? 0) === r} className="size-4 accent-brand" />
                {r ? `${r} stars & up` : "Any rating"}
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <fieldset className="space-y-1 text-sm">
        <legend className="mb-2 text-sm font-bold">Availability & offers</legend>
        <label className="flex min-h-9 cursor-pointer items-center gap-2.5">
          <input type="checkbox" name="stock" value="1" defaultChecked={selected.inStock} className="size-4 accent-brand" />
          In stock only
        </label>
        <label className="flex min-h-9 cursor-pointer items-center gap-2.5">
          <input type="checkbox" name="deals" value="1" defaultChecked={selected.deals} className="size-4 accent-brand" />
          On sale
        </label>
      </fieldset>

      <div className="flex gap-2">
        <button type="submit" className="btn-primary flex-1">
          Apply filters
        </button>
        <Link href={props.clearHref} className="btn-secondary">
          Clear
        </Link>
      </div>
    </form>
  );

  const activeCount =
    selected.brands.length +
    (selected.min || selected.max ? 1 : 0) +
    (selected.rating ? 1 : 0) +
    (selected.inStock ? 1 : 0) +
    (selected.deals ? 1 : 0) +
    (props.categoryParam ? 1 : 0);
  return <FilterPanel activeCount={activeCount}>{form}</FilterPanel>;
}
