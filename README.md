# Shoplane: full-stack storefront

Shoplane is an original demo shop built with **Next.js 16 (App Router)**, **Supabase** (Postgres, Auth, RLS) and **Stripe Checkout in test mode**. The layout follows the MegaMart Figma community design, but the brand, copy and catalogue are original. Every product, brand and price is sample data.

> **Test mode only.** The app refuses to start a payment with anything but a Stripe test key (`sk_test_…`). No real card is ever charged, and the UI says so on the checkout, success and order pages.

## What's included

| Area | Details |
| --- | --- |
| Browse | Home page (hero carousel, smartphone deals, top categories, brand carousel, daily essentials), department dropdowns, a mobile side menu, and category pages with subcategory links |
| Search | Header search with submit and clear (Esc also clears); full-text prefix search with ranking in Postgres; result count; filters for brand, department, price, rating, in stock and on sale, which keep the query; sort; pagination; removable filter chips; no-results state; loading skeleton and error state |
| Product | Gallery, variant picker (sold-out options disabled), quantity stepper capped at stock, add-to-cart feedback, low-stock and out-of-stock states, specs, related products |
| Cart | Guests: an httpOnly cookie. Signed-in customers: the `cart_items` table, with the guest cart merged in on sign-in. Persists across reloads. Live repricing on every view; lines whose stock changed are flagged and block checkout. Update, remove, empty state, and clearly labelled estimates |
| Checkout | Server action validates the address, **re-prices the cart on the server**, creates a `pending_payment` order and reserves stock, then creates a Stripe Checkout Session from server prices (30-minute expiry, idempotency key) and checks Stripe's total against the order's |
| Outcomes | Success page (paid / still processing / failed / cancelled), cancelled page (expires the session, cancels the order, returns stock), and a webhook that keeps order state right even if the browser never returns |
| Accounts | Supabase Auth: sign up (with email confirmation), sign in, sign out, forgot and reset password, profile name, order history and order detail. **Placing an order requires signing in**; the cart is kept and merged on sign-in |
| Test sign-in | One-click **Demo account** (comes with sample orders at different delivery stages) and **Guest sign-in** (a fresh throwaway account), so testers never create a real account. See [Demo and guest sign-in](#demo-and-guest-sign-in) |
| Order tracking | A page per order with the order number, items, delivery address, estimated arrival and current status, a 7-stage timeline (placed → confirmed → packing → dispatched → in transit → out for delivery → delivered) with timestamps, and an animated van driving the route. Clearly labelled **Simulated**: there's no carrier integration, so progress is estimated from the payment time and delivery method, and moves on by itself. Also shown in order history, on the order confirmation and in **Track your order** (order number + email, for older guest orders) |
| Motion | Page cross-fades (React `<ViewTransition>`), content fade-ins, cart badge pop, menu drawer slide, button press feedback, and a hover state plus pointer cursor on every clickable element. `prefers-reduced-motion` turns movement off (the van jumps straight to its stop) |
| Security | RLS on every table; the secret Supabase key and Stripe keys are used only in server-only modules; customer-facing errors are generic, with details logged on the server |

## 1. Prerequisites

- Node.js 20.9+ and npm
- A Supabase project (the free tier is fine)
- A Stripe account; only **test mode** keys are used
- Optional: the [Stripe CLI](https://docs.stripe.com/stripe-cli), for forwarding webhooks locally

## 2. Install

```bash
npm install
cp .env.example .env.local
```

## 3. Environment variables

Fill in `.env.local`. It is gitignored; never commit real keys.

| Variable | Where it's used | Where to find it |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Stripe return URLs, auth email links | `http://localhost:3000` locally |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser and server | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser and server (RLS applies) | Supabase → Project Settings → API Keys → Publishable key (`sb_publishable_…`) |
| `SUPABASE_SECRET_KEY` | **Server only.** Creates and updates orders and reserves stock | Supabase → API Keys → Secret key (`sb_secret_…`) |
| `STRIPE_SECRET_KEY` | **Server only** | Stripe Dashboard (test mode) → Developers → API keys (`sk_test_…`) |
| `STRIPE_WEBHOOK_SECRET` | **Server only.** Verifies webhook signatures | `stripe listen` output, or the endpoint's signing secret (`whsec_…`) |
| `DEMO_SIGN_IN` | Optional. `true`/`false` turns the one-click demo and guest sign-in on or off | Defaults to **on** in development and **off** in production |

`SUPABASE_SECRET_KEY` and the Stripe keys are read only through `src/lib/env.ts`, which imports `server-only`; a client bundle that imported it would fail to build. If a key is missing, checkout shows a friendly "payment setup is incomplete" message and the server logs which variable is missing.

## 4. Database: migrations and seed data

The schema lives in versioned migrations:

| File | Contents |
| --- | --- |
| `supabase/migrations/20261217000001_schema.sql` | Tables, enums, constraints, indexes, the profile trigger, stock reserve/release functions, `replace_cart`, and all RLS policies |
| `supabase/migrations/20261217000002_search.sql` | `search_products` and `search_brand_facets` RPCs |
| `supabase/seed.sql` | 8 departments, 20 subcategories, 60 products, 110 variants, including a few out-of-stock and low-stock items. Safe to re-run: it upserts by slug and SKU |

**Option A: SQL editor (no tools needed).** In Supabase → SQL Editor, paste and run each file in the order above.

**Option B: Supabase CLI.**

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push          # applies supabase/migrations/*
```

Then run `supabase/seed.sql` in the SQL editor. Alternatively, use `npx supabase db reset --linked`, which applies the migrations and the seed but **wipes the database**.

### Auth settings

In Supabase → Authentication → URL Configuration:

- **Site URL:** `http://localhost:3000`
- **Redirect URLs:** add `http://localhost:3000/auth/confirm`, plus your production URL's `/auth/confirm`

Confirmation and password-reset emails land on `/auth/confirm`. It accepts both the PKCE `?code=` links (the default) and `?token_hash=&type=` links. If email confirmation is turned off in Authentication → Providers → Email, sign-up signs the customer in straight away.

Supabase's built-in mailer only delivers to real inboxes (it rejects addresses such as `@example.com`) and is heavily rate-limited, so add your own SMTP provider before real customers sign up. For local testing without email, create a confirmed user in **Authentication → Users → Add user** with "Auto confirm" ticked, or from a terminal with the secret key:

```bash
curl -X POST "$NEXT_PUBLIC_SUPABASE_URL/auth/v1/admin/users" \
  -H "apikey: $SUPABASE_SECRET_KEY" -H "Authorization: Bearer $SUPABASE_SECRET_KEY" \
  -H "Content-Type: application/json" \
  -d '{"email":"you+test@yourdomain.com","password":"choose-a-test-password","email_confirm":true,"user_metadata":{"full_name":"Test Customer"}}'
```

## 5. Stripe (test mode) and webhooks

1. Turn on **Test mode** in the Stripe Dashboard and copy the secret key (`sk_test_…`) into `STRIPE_SECRET_KEY`.
2. Forward webhooks to your dev server:

   ```bash
   brew install stripe/stripe-cli/stripe
   stripe login
   stripe listen --forward-to localhost:3000/api/stripe/webhook --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,checkout.session.expired
   ```

   Copy the `whsec_…` it prints into `STRIPE_WEBHOOK_SECRET` (`next dev` reloads `.env.local` by itself).

   The CLI must listen on **the same Stripe account as `STRIPE_SECRET_KEY`**. If your key belongs to a Stripe *sandbox* (the checkout page shows a "Sandbox" badge) and `stripe login` picked another account, no events arrive. Add `--api-key "$STRIPE_SECRET_KEY"` to the `stripe listen` command to tie it to the key's account; that also prints a different `whsec_…`.

3. **In production**, add an endpoint in Stripe → Developers → Webhooks pointing to `https://<your-domain>/api/stripe/webhook` for the same four events, and use that endpoint's signing secret.

How payment state flows:

- **Paid:** The success redirect (`/api/checkout/complete`) asks Stripe for the session and marks the order `paid` right away. The `checkout.session.completed` webhook does the same, so the order is updated even if the customer closes the tab. Both paths are idempotent.
- **Cancelled:** "Back" on Stripe's page goes to `/api/checkout/cancel`. It expires the session so it can't be paid later, sets the order to `cancelled`, and returns the reserved stock. The cart is kept.
- **Expired:** An abandoned session expires after 30 minutes. The webhook marks the order `cancelled` / `expired` and returns the stock.
- **Failed:** Declined cards stay on Stripe's page so the customer can retry. Delayed payment methods that fail arrive as `async_payment_failed`, which marks the order `payment_failed` and returns the stock. If creating the session fails, the order is closed as `failed` and the customer sees "You have not been charged".
- Webhook events are recorded in `payment_events`, so a redelivered event is processed only once.
- Sessions are created with Adaptive Pricing turned off, so customers always pay the USD amount the order was priced in.

## 6. Run

```bash
npm run dev        # http://localhost:3000
npm run lint
npm run build      # needs the database migrated and seeded: pages are prerendered from it
npm start
```

### Demo and guest sign-in

Checkout requires an account. So that nobody needs a real account or inbox to test, the sign-in and sign-up pages offer two one-click options (shown only when `DEMO_SIGN_IN` is on):

- **Demo account**: a shared account, `shoplane.demo@example.com`. On first use the server adds four sample orders placed at different times, so you can open tracking at *Preparing and packing*, *In transit*, *Out for delivery* and *Delivered* straight away. They are marked paid without Stripe and reserve no stock.
- **Guest sign-in**: creates a fresh account (`guest.<random>@guest.example.com`) for this browser only.

Both are real Supabase users, so RLS, carts and order history behave exactly as for customers. The server creates them with the secret key and signs the browser in by issuing and immediately redeeming a one-time magic-link token: there is no password, and nothing secret is in the repository or the browser. Turn it off for a real store with `DEMO_SIGN_IN=false` (it's already off in production builds unless you set `true`).

## 7. Testing the customer journeys

Stripe test cards (any future expiry, any CVC, any postcode):

| Card | Result |
| --- | --- |
| `4242 4242 4242 4242` | Succeeds |
| `4000 0000 0000 0002` | Declined (stays on Stripe's page; nothing is charged) |
| `4000 0025 0000 3155` | Requires 3-D Secure authentication |

1. **Browse:** Open the home page, use a department dropdown (e.g. Electronics → Mobiles), and the ☰ menu on mobile.
2. **Search:** Search `headph` (prefix match), filter by brand and price, sort by price, clear filters. Search `zzzz` to see the no-results state.
3. **Product:** Open *Stride Runner Sneakers*: size US 11 is sold out and disabled. *Lumio C55* is fully out of stock, and *Kairo X1 Lite* shows low stock.
4. **Cart:** Add items, reload (the cart persists), change quantities, remove an item, empty the cart.
5. **Checkout:** Signed out, the cart's button reads *Sign in to check out* and leads to sign-in. Use **Guest sign-in**: you return to checkout with your cart and email filled in. Switch delivery to Express and watch the total update, then pay with `4242…`.
6. **Saved order:** The success page shows the order as **Paid (test mode)**. In Supabase → Table editor → `orders`, `status = paid` and `payment_status = paid`. Variant stock is reduced.
7. **Cancel:** Start checkout, click back on Stripe's page. The cancelled page shows, the order is `cancelled`, the stock is returned and the cart is unchanged.
8. **Accounts:** Sign up, confirm the email, then sign in; the guest cart merges into your account. Check out, then see the order under **Your account**. Sign out, and use **Forgot password**.
9. **Order tracking:** Sign in with **Demo account** and open each order under **Your account**: the van drives to the current stage, the timeline highlights it, and upcoming stages show expected times. A newly paid order starts at *Order confirmed*. **Track your order** does the same lookup by order number and email.
10. **Motion and hover:** Hover over buttons, chips, cards and links; navigate between pages. Turn on your OS "reduce motion" setting and reload a tracking page: nothing animates and the van sits at its stop.
11. **Layouts:** Check at desktop (≥1024px), tablet (768px) and mobile (375px) widths.

## Project structure

```
src/
  app/                    routes (App Router)
    api/checkout/…        Stripe success/cancel return handlers
    api/stripe/webhook    Stripe webhook (signature-verified, idempotent)
    auth/confirm          auth email landing (code + token_hash)
    account/…             sign-in/up, password, profile, order history
    c/[slug], search, p/[slug], cart, checkout/…, orders/track, help/[slug]
  components/             UI (header, listing, product, cart, checkout, orders)
  lib/
    catalog.ts            cached catalogue reads ('use cache', tag "catalog")
    cart.ts               cookie/DB cart + server-side pricing (server-only)
    orders.ts             order writes via the secret key (server-only)
    stripe.ts, env.ts     server-only config; refuses non-test Stripe keys
    supabase/             browser-less public client, SSR client, admin client
  proxy.ts                refreshes the Supabase session cookie
supabase/migrations, supabase/seed.sql
```

## Known limitations

- **Tax** isn't calculated; it's $0, and the UI says so. Stripe Tax could be added to the session.
- **No rate limiting** on sign-in, sign-up or the guest order lookup beyond Supabase Auth's own limits. Add an edge rate limiter before going live.
- **Reserved stock** for abandoned checkouts is returned when Stripe's `checkout.session.expired` webhook arrives (30 minutes). Without a webhook configured, return happens only when the customer clicks back on Stripe's page.
- **Order emails:** the app sends no order confirmation emails of its own. Customers see the confirmation page, their account history or Track your order.
- **Product images** are Unsplash photos used as placeholders.
- **Fulfilment, refunds and admin screens** are out of scope. The `fulfilled` and `refunded` statuses exist in the schema for future use.
- **Delivery tracking is simulated.** There's no carrier connection; stages and times are estimated from the payment time and delivery method (`src/lib/tracking.ts`) and labelled *Simulated* in the UI. Replace `buildTracking` with carrier events to make it live.
- **Demo and guest accounts** are real Supabase users and aren't cleaned up automatically. Delete old `guest.*@guest.example.com` users from Supabase → Authentication when you like.
