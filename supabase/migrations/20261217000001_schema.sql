-- Storefront schema: catalog, customer profiles, carts, orders and payments.
-- Money is stored as integer cents. Every table has RLS enabled; the catalog is
-- public-read, customer data is owner-only, and orders/payments are written only
-- by the server using the secret key (which bypasses RLS).

create extension if not exists pg_trgm;

-- ------------------------------------------------------------------ enums

create type public.order_status as enum (
  'pending_payment',  -- order created, customer sent to Stripe Checkout
  'paid',             -- payment confirmed by Stripe
  'payment_failed',   -- Stripe reported a failed payment
  'cancelled',        -- customer cancelled or the checkout session expired
  'fulfilled'         -- shipped (not driven by the app yet; for admin use)
);

create type public.payment_status as enum ('unpaid', 'paid', 'failed', 'cancelled', 'expired', 'refunded');

-- ------------------------------------------------------------------ helpers

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ------------------------------------------------------------------ catalog

-- Weighted full-text document for product search: name > brand/tags > description.
-- Declared immutable (array_to_string is only stable) so it can back a generated column.
create or replace function public.product_search_vector(p_name text, p_brand text, p_tags text[], p_description text)
returns tsvector language sql immutable parallel safe set search_path = '' as $$
  select setweight(to_tsvector('english'::regconfig, coalesce(p_name, '')), 'A') ||
         setweight(to_tsvector('english'::regconfig, coalesce(p_brand, '')), 'B') ||
         setweight(to_tsvector('english'::regconfig, coalesce(array_to_string(p_tags, ' '), '')), 'B') ||
         setweight(to_tsvector('english'::regconfig, coalesce(p_description, '')), 'C')
$$;

create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name        text not null check (length(name) between 1 and 80),
  description text,
  image_url   text,
  parent_id   uuid references public.categories(id) on delete restrict, -- null = top-level department
  sort_order  int  not null default 0,
  created_at  timestamptz not null default now()
);
create index categories_parent_idx on public.categories (parent_id, sort_order);

create table public.products (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name             text not null check (length(name) between 1 and 200),
  brand            text,
  description      text not null default '',
  category_id      uuid not null references public.categories(id) on delete restrict,
  price_cents      int  not null check (price_cents >= 0),
  compare_at_cents int  check (compare_at_cents is null or compare_at_cents > price_cents),
  currency         text not null default 'usd' check (currency = 'usd'),
  rating           numeric(2,1) not null default 0 check (rating between 0 and 5),
  review_count     int  not null default 0 check (review_count >= 0),
  attributes       jsonb not null default '{}'::jsonb,  -- spec table: {"Material": "Cotton", ...}
  tags             text[] not null default '{}',
  is_featured      boolean not null default false,
  is_active        boolean not null default true,
  search           tsvector generated always as (public.product_search_vector(name, brand, tags, description)) stored,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index products_category_idx on public.products (category_id) where is_active;
create index products_price_idx    on public.products (price_cents) where is_active;
create index products_search_idx   on public.products using gin (search);
create index products_name_trgm    on public.products using gin (name gin_trgm_ops);
create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

create table public.product_images (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products(id) on delete cascade,
  url         text not null,
  alt         text not null default '',
  sort_order  int  not null default 0,
  created_at  timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id, sort_order);

-- A product has one or more variants; each variant carries its own stock.
-- Products without options have a single default variant.
create table public.product_variants (
  id           uuid primary key default gen_random_uuid(),
  product_id   uuid not null references public.products(id) on delete cascade,
  sku          text not null unique,
  name         text not null default 'Default',          -- e.g. "Black / M"
  options      jsonb not null default '{}'::jsonb,        -- e.g. {"Color": "Black", "Size": "M"}
  price_cents  int  check (price_cents is null or price_cents >= 0), -- null = product price
  stock        int  not null default 0 check (stock >= 0),
  sort_order   int  not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index product_variants_product_idx on public.product_variants (product_id, sort_order);
create trigger product_variants_updated_at before update on public.product_variants
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------------ customers

create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text check (full_name is null or length(full_name) <= 120),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Signed-in customers' carts live here; guests keep theirs in a cookie.
create table public.cart_items (
  user_id     uuid not null references auth.users(id) on delete cascade,
  variant_id  uuid not null references public.product_variants(id) on delete cascade,
  quantity    int  not null check (quantity between 1 and 20),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (user_id, variant_id)
);
create trigger cart_items_updated_at before update on public.cart_items
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------------ orders

create sequence public.order_number_seq start 100001;

create table public.orders (
  id                          uuid primary key default gen_random_uuid(),
  order_number                text not null unique default ('SL-' || nextval('public.order_number_seq')),
  user_id                     uuid references auth.users(id) on delete set null, -- null = guest
  email                       text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  status                      public.order_status   not null default 'pending_payment',
  payment_status              public.payment_status not null default 'unpaid',
  currency                    text not null default 'usd',
  subtotal_cents              int  not null check (subtotal_cents >= 0),
  shipping_cents              int  not null default 0 check (shipping_cents >= 0),
  tax_cents                   int  not null default 0 check (tax_cents >= 0),
  total_cents                 int  not null check (total_cents = subtotal_cents + shipping_cents + tax_cents),
  shipping_method             text not null,
  shipping_name               text not null,
  shipping_phone              text,
  shipping_address            jsonb not null,  -- {line1, line2, city, state, postal_code, country}
  stripe_checkout_session_id  text unique,
  stripe_payment_intent_id    text,
  stock_reserved              boolean not null default false,
  paid_at                     timestamptz,
  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now()
);
create index orders_user_idx  on public.orders (user_id, created_at desc);
create index orders_email_idx on public.orders (lower(email));
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id                uuid primary key default gen_random_uuid(),
  order_id          uuid not null references public.orders(id) on delete cascade,
  product_id        uuid references public.products(id) on delete set null,
  variant_id        uuid references public.product_variants(id) on delete set null,
  -- snapshot of what was bought, so history survives catalog changes
  product_name      text not null,
  product_slug      text,
  variant_name      text not null,
  sku               text not null,
  image_url         text,
  unit_price_cents  int not null check (unit_price_cents >= 0),
  quantity          int not null check (quantity between 1 and 20),
  line_total_cents  int not null check (line_total_cents = unit_price_cents * quantity),
  created_at        timestamptz not null default now()
);
create index order_items_order_idx on public.order_items (order_id);

-- Stripe webhook events already processed (idempotency + audit trail).
create table public.payment_events (
  stripe_event_id  text primary key,
  type             text not null,
  order_id         uuid references public.orders(id) on delete set null,
  created_at       timestamptz not null default now()
);

-- ------------------------------------------------------------------ stock

-- Reserve stock for every line of an order, all or nothing. Called by the server
-- when a checkout session is created; raises if any variant is short.
create or replace function public.reserve_order_stock(p_order_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  r record;
begin
  if exists (select 1 from public.orders where id = p_order_id and stock_reserved) then
    return;
  end if;
  for r in select variant_id, quantity from public.order_items where order_id = p_order_id loop
    update public.product_variants set stock = stock - r.quantity
      where id = r.variant_id and stock >= r.quantity;
    if not found then
      raise exception 'insufficient_stock' using errcode = 'P0001', detail = r.variant_id::text;
    end if;
  end loop;
  update public.orders set stock_reserved = true where id = p_order_id;
end $$;

-- Give reserved stock back (cancelled, expired or failed checkout). Idempotent.
create or replace function public.release_order_stock(p_order_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  r record;
begin
  update public.orders set stock_reserved = false
    where id = p_order_id and stock_reserved and payment_status <> 'paid';
  if not found then
    return;
  end if;
  for r in select variant_id, quantity from public.order_items
           where order_id = p_order_id and variant_id is not null loop
    update public.product_variants set stock = stock + r.quantity where id = r.variant_id;
  end loop;
end $$;

revoke all on function public.reserve_order_stock(uuid) from public, anon, authenticated;
revoke all on function public.release_order_stock(uuid) from public, anon, authenticated;

-- Replace the signed-in customer's cart in one statement.
create or replace function public.replace_cart(p_lines jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  delete from public.cart_items where user_id = auth.uid();
  insert into public.cart_items (user_id, variant_id, quantity)
  select auth.uid(), (l ->> 'variantId')::uuid, (l ->> 'quantity')::int
  from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb)) as l;
end $$;

grant execute on function public.replace_cart(jsonb) to authenticated;

-- ------------------------------------------------------------------ RLS

alter table public.categories       enable row level security;
alter table public.products         enable row level security;
alter table public.product_images   enable row level security;
alter table public.product_variants enable row level security;
alter table public.profiles         enable row level security;
alter table public.cart_items       enable row level security;
alter table public.orders           enable row level security;
alter table public.order_items      enable row level security;
alter table public.payment_events   enable row level security;

-- Catalog: anyone can read active products.
create policy "categories are public" on public.categories
  for select to anon, authenticated using (true);
create policy "active products are public" on public.products
  for select to anon, authenticated using (is_active);
create policy "images of active products are public" on public.product_images
  for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.is_active));
create policy "variants of active products are public" on public.product_variants
  for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.is_active));

-- Profiles: owner only.
create policy "read own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "update own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Cart: owner only.
create policy "read own cart" on public.cart_items
  for select to authenticated using (user_id = (select auth.uid()));
create policy "insert own cart" on public.cart_items
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "update own cart" on public.cart_items
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "delete own cart" on public.cart_items
  for delete to authenticated using (user_id = (select auth.uid()));

-- Orders: customers can read their own; only the server (secret key) writes.
create policy "read own orders" on public.orders
  for select to authenticated using (user_id = (select auth.uid()));
create policy "read own order items" on public.order_items
  for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));

-- payment_events: no policies, so only the secret key can touch it.
