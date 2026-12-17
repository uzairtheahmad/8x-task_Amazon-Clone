import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { SHIPPING_METHODS, shippingCents, type ShippingMethod } from "@/lib/shipping";

/**
 * Sample orders for the shared demo account, so order tracking can be explored
 * without paying. Each one is placed relative to "now" so it sits at a different
 * delivery stage. They are marked paid without Stripe (no stock is reserved),
 * and are only ever created for the demo account.
 */
const SAMPLES: { slugs: string[]; method: ShippingMethod; hoursAgo: number }[] = [
  { slugs: ["sonora-air-buds"], method: "express", hoursAgo: 1.5 }, // preparing
  { slugs: ["stride-runner-sneakers", "coastline-polarized-sunglasses"], method: "standard", hoursAgo: 40 }, // in transit
  { slugs: ["nova-m13"], method: "express", hoursAgo: 23 }, // out for delivery
  { slugs: ["brewcraft-espresso-machine"], method: "standard", hoursAgo: 24 * 6 }, // delivered
];

const ADDRESS = { line1: "221 Market Street", line2: "Apt 4B", city: "Springfield", state: "IL", postal_code: "62701", country: "US" };

type VariantRow = {
  id: string;
  name: string;
  sku: string;
  price_cents: number | null;
  product: { id: string; slug: string; name: string; price_cents: number; images: { url: string; sort_order: number }[] } | null;
};

export async function ensureDemoOrders(userId: string, email: string, name: string): Promise<void> {
  // Untyped on purpose: the app's insert types (rightly) don't allow setting
  // status, paid_at or created_at, which these back-dated samples need.
  const admin = createAdminClient() as unknown as SupabaseClient;

  const { count, error: countError } = await admin
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  if (countError) throw new Error(countError.message);
  if ((count ?? 0) > 0) return;

  const slugs = [...new Set(SAMPLES.flatMap((s) => s.slugs))];
  const { data, error } = await admin
    .from("product_variants")
    .select("id, name, sku, price_cents, sort_order, product:products!inner(id, slug, name, price_cents, images:product_images(url, sort_order))")
    .in("product.slug", slugs)
    .order("sort_order");
  if (error) throw new Error(error.message);
  const firstVariant = new Map<string, VariantRow>();
  for (const v of (data ?? []) as unknown as VariantRow[]) {
    if (v.product && !firstVariant.has(v.product.slug)) firstVariant.set(v.product.slug, v);
  }

  const now = Date.now();
  for (const sample of SAMPLES) {
    const lines = sample.slugs.map((s) => firstVariant.get(s)).filter((v): v is VariantRow => !!v?.product);
    if (lines.length === 0) continue;
    const priced = lines.map((v) => {
      const unit = v.price_cents ?? v.product!.price_cents;
      return { v, unit, qty: 1 };
    });
    const subtotal = priced.reduce((n, l) => n + l.unit * l.qty, 0);
    const shipping = shippingCents(sample.method, subtotal);
    const placedAt = new Date(now - sample.hoursAgo * 3_600_000);
    const paidAt = new Date(placedAt.getTime() + 90_000);

    const { data: order, error: orderError } = await admin
      .from("orders")
      .insert({
        user_id: userId,
        email,
        status: "paid",
        payment_status: "paid",
        subtotal_cents: subtotal,
        shipping_cents: shipping,
        tax_cents: 0,
        total_cents: subtotal + shipping,
        shipping_method: SHIPPING_METHODS[sample.method].label,
        shipping_name: name,
        shipping_phone: null,
        shipping_address: ADDRESS,
        stock_reserved: false,
        paid_at: paidAt.toISOString(),
        created_at: placedAt.toISOString(),
      })
      .select("id")
      .single();
    if (orderError) throw new Error(orderError.message);

    const { error: itemsError } = await admin.from("order_items").insert(
      priced.map(({ v, unit, qty }) => ({
        order_id: order.id,
        product_id: v.product!.id,
        variant_id: v.id,
        product_name: v.product!.name,
        product_slug: v.product!.slug,
        variant_name: v.name,
        sku: v.sku,
        image_url: [...v.product!.images].sort((a, b) => a.sort_order - b.sort_order)[0]?.url ?? null,
        unit_price_cents: unit,
        quantity: qty,
        line_total_cents: unit * qty,
        created_at: placedAt.toISOString(),
      })),
    );
    if (itemsError) throw new Error(itemsError.message);
  }
}
