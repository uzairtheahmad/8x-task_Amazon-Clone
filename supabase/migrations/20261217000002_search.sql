-- Product search and listing in one place: keyword (prefix) matching with
-- relevance ranking, category/brand/price/rating/stock/deal filters, sorting
-- and pagination. SECURITY INVOKER, so the catalog RLS policies still apply.

-- Turn free text into a prefix tsquery: "wirel head" -> 'wirel':* & 'head':*
create or replace function public.prefix_tsquery(p_text text)
returns tsquery language sql immutable parallel safe set search_path = '' as $$
  select case when count(*) = 0 then null
              else to_tsquery('english'::regconfig, string_agg(quote_literal(w) || ':*', ' & '))
         end
  from unnest(regexp_split_to_array(lower(coalesce(p_text, '')), '[^a-z0-9]+')) as w
  where w <> ''
$$;

create or replace function public.search_products(
  p_query        text    default null,
  p_category_ids uuid[]  default null,
  p_brands       text[]  default null,
  p_min_cents    int     default null,
  p_max_cents    int     default null,
  p_min_rating   numeric default null,
  p_in_stock     boolean default false,
  p_deals        boolean default false,
  p_sort         text    default 'relevance',
  p_limit        int     default 24,
  p_offset       int     default 0
)
returns table (
  id               uuid,
  slug             text,
  name             text,
  brand            text,
  category_id      uuid,
  price_cents      int,
  compare_at_cents int,
  rating           numeric,
  review_count     int,
  image_url        text,
  image_alt        text,
  in_stock         boolean,
  total_count      bigint
)
language sql stable security invoker set search_path = '' as $$
  with q as (
    select public.prefix_tsquery(p_query) as tsq,
           nullif(trim(coalesce(p_query, '')), '') as raw
  ),
  matched as (
    select p.*,
           case when q.tsq is not null and p.search @@ q.tsq then ts_rank(p.search, q.tsq) else 0 end
             + case when q.raw is not null and p.name ilike '%' || q.raw || '%' then 0.5 else 0 end as rank,
           exists (select 1 from public.product_variants v where v.product_id = p.id and v.stock > 0) as has_stock
    from public.products p, q
    where p.is_active
      and (q.raw is null
           or (q.tsq is not null and p.search @@ q.tsq)
           or p.name ilike '%' || q.raw || '%'
           or p.brand ilike '%' || q.raw || '%')
      and (p_category_ids is null or p.category_id = any (p_category_ids))
      and (p_brands is null or cardinality(p_brands) = 0 or p.brand = any (p_brands))
      and (p_min_cents is null or p.price_cents >= p_min_cents)
      and (p_max_cents is null or p.price_cents <= p_max_cents)
      and (p_min_rating is null or p.rating >= p_min_rating)
      and (not p_deals or p.compare_at_cents is not null)
  )
  select m.id, m.slug, m.name, m.brand, m.category_id, m.price_cents, m.compare_at_cents,
         m.rating, m.review_count,
         img.url, img.alt,
         m.has_stock,
         count(*) over () as total_count
  from matched m
  left join lateral (
    select i.url, i.alt from public.product_images i
    where i.product_id = m.id order by i.sort_order limit 1
  ) img on true
  where (not p_in_stock or m.has_stock)
  order by
    case when p_sort = 'price-asc'  then m.price_cents end asc,
    case when p_sort = 'price-desc' then m.price_cents end desc,
    case when p_sort = 'rating'     then m.rating end desc,
    case when p_sort = 'rating'     then m.review_count end desc,
    case when p_sort = 'newest'     then m.created_at end desc,
    case when p_sort = 'discount'   then coalesce(1 - m.price_cents::numeric / nullif(m.compare_at_cents, 0), 0) end desc,
    case when p_sort = 'relevance'  then m.rank end desc,
    m.is_featured desc,
    m.review_count desc,
    m.id
  limit least(greatest(coalesce(p_limit, 24), 1), 60)
  offset greatest(coalesce(p_offset, 0), 0)
$$;

-- Brands (with counts) available for the current keyword + category, used to
-- build the brand filter. Ignores the other filters on purpose so choosing a
-- brand never hides the other brand options.
create or replace function public.search_brand_facets(
  p_query        text   default null,
  p_category_ids uuid[] default null
)
returns table (brand text, product_count bigint)
language sql stable security invoker set search_path = '' as $$
  with q as (
    select public.prefix_tsquery(p_query) as tsq,
           nullif(trim(coalesce(p_query, '')), '') as raw
  )
  select p.brand, count(*)
  from public.products p, q
  where p.is_active and p.brand is not null
    and (q.raw is null
         or (q.tsq is not null and p.search @@ q.tsq)
         or p.name ilike '%' || q.raw || '%'
         or p.brand ilike '%' || q.raw || '%')
    and (p_category_ids is null or p.category_id = any (p_category_ids))
  group by p.brand
  order by count(*) desc, p.brand
$$;

grant execute on function public.prefix_tsquery(text) to anon, authenticated;
grant execute on function public.search_products(text, uuid[], text[], int, int, numeric, boolean, boolean, text, int, int) to anon, authenticated;
grant execute on function public.search_brand_facets(text, uuid[]) to anon, authenticated;
