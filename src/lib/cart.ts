import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Database } from "@/lib/supabase/types";
import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createPublicClient } from "@/lib/supabase/public";

/**
 * The cart is a list of (variant, quantity) lines.
 * - Guests: stored in an httpOnly cookie as "variantId:qty|variantId:qty".
 * - Signed-in customers: stored in public.cart_items (RLS: owner only).
 * Prices, names and stock are never stored in the cart; they are looked up
 * live every time the cart is shown or checked out.
 */

export { MAX_QUANTITY as MAX_LINE_QUANTITY } from "@/lib/limits";
import { MAX_QUANTITY } from "@/lib/limits";
const MAX_LINES = 50;
const COOKIE = "cart";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type CartLine = { variantId: string; quantity: number };

export type LineStatus = "ok" | "adjusted" | "out_of_stock" | "unavailable";

export type PricedLine = {
  variantId: string;
  requestedQuantity: number;
  quantity: number; // what can actually be bought now
  status: LineStatus;
  productId: string | null;
  slug: string | null;
  name: string;
  variantName: string;
  sku: string;
  imageUrl: string | null;
  imageAlt: string;
  unitPriceCents: number;
  compareAtCents: number | null;
  lineTotalCents: number;
  stock: number;
};

export type PricedCart = {
  lines: PricedLine[];
  itemCount: number; // purchasable units
  subtotalCents: number;
  hasIssues: boolean;
};

export function parseCartCookie(value: string | undefined): CartLine[] {
  if (!value) return [];
  const lines: CartLine[] = [];
  for (const part of value.split("|").slice(0, MAX_LINES)) {
    const [variantId, qty] = part.split(":");
    const quantity = Number(qty);
    if (UUID.test(variantId ?? "") && Number.isInteger(quantity) && quantity >= 1) {
      lines.push({ variantId, quantity: Math.min(quantity, MAX_QUANTITY) });
    }
  }
  return mergeLines(lines);
}

function serialize(lines: CartLine[]): string {
  return lines.map((l) => `${l.variantId}:${l.quantity}`).join("|");
}

/** Combine duplicate variants and clamp quantities. */
export function mergeLines(lines: CartLine[]): CartLine[] {
  const map = new Map<string, number>();
  for (const l of lines) map.set(l.variantId, Math.min((map.get(l.variantId) ?? 0) + l.quantity, MAX_QUANTITY));
  return [...map].map(([variantId, quantity]) => ({ variantId, quantity }));
}

export async function readCartLines(): Promise<CartLine[]> {
  const user = await getUser();
  if (!user) {
    return parseCartCookie((await cookies()).get(COOKIE)?.value);
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cart_items")
    .select("variant_id, quantity")
    .order("created_at");
  if (error) {
    console.error("[cart] read failed:", error.message);
    throw new Error("Could not load your cart");
  }
  return data.map((r) => ({ variantId: r.variant_id, quantity: r.quantity }));
}

/** Persist the cart. Only callable from Server Actions and Route Handlers. */
export async function writeCartLines(lines: CartLine[]): Promise<void> {
  const clean = mergeLines(lines.filter((l) => l.quantity > 0)).slice(0, MAX_LINES);
  const user = await getUser();
  if (!user) {
    const store = await cookies();
    if (clean.length === 0) store.delete(COOKIE);
    else
      store.set(COOKIE, serialize(clean), {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    return;
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("replace_cart", { p_lines: clean });
  if (error) {
    console.error("[cart] write failed:", error.message);
    throw new Error("Could not update your cart");
  }
}

/**
 * Move a guest cookie cart into the customer's saved cart right after sign-in.
 * Takes the client that just signed in, because its session is not yet
 * visible to a fresh client created from the request cookies.
 */
export async function mergeGuestCartInto(supabase: SupabaseClient<Database>): Promise<void> {
  const store = await cookies();
  const guest = parseCartCookie(store.get(COOKIE)?.value);
  if (guest.length === 0) return;
  const { data, error } = await supabase.from("cart_items").select("variant_id, quantity");
  if (error) {
    console.error("[cart] merge read failed:", error.message);
    return; // keep the guest cookie; nothing is lost
  }
  const saved = data.map((r) => ({ variantId: r.variant_id, quantity: r.quantity }));
  const merged = mergeLines([...saved, ...guest]).slice(0, MAX_LINES);
  const { error: writeError } = await supabase.rpc("replace_cart", { p_lines: merged });
  if (writeError) {
    console.error("[cart] merge write failed:", writeError.message);
    return;
  }
  store.delete(COOKIE);
}

export async function clearGuestCartCookie(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

type VariantRow = {
  id: string;
  sku: string;
  name: string;
  price_cents: number | null;
  stock: number;
  product: {
    id: string;
    slug: string;
    name: string;
    price_cents: number;
    compare_at_cents: number | null;
    images: { url: string; alt: string; sort_order: number }[];
  } | null;
};

/** Look up live price and stock for cart lines. Never cached. */
export async function priceLines(lines: CartLine[]): Promise<PricedCart> {
  if (lines.length === 0) return { lines: [], itemCount: 0, subtotalCents: 0, hasIssues: false };

  const { data, error } = await createPublicClient()
    .from("product_variants")
    .select(
      "id, sku, name, price_cents, stock, product:products(id, slug, name, price_cents, compare_at_cents, images:product_images(url, alt, sort_order))",
    )
    .in("id", lines.map((l) => l.variantId))
    .overrideTypes<VariantRow[], { merge: false }>();
  if (error) {
    console.error("[cart] pricing failed:", error.message);
    throw new Error("Could not load prices for your cart");
  }
  const byId = new Map(data.map((v) => [v.id, v]));

  const priced: PricedLine[] = lines.map((line) => {
    const v = byId.get(line.variantId);
    if (!v || !v.product) {
      return {
        variantId: line.variantId,
        requestedQuantity: line.quantity,
        quantity: 0,
        status: "unavailable",
        productId: null,
        slug: null,
        name: "Item no longer available",
        variantName: "",
        sku: "",
        imageUrl: null,
        imageAlt: "",
        unitPriceCents: 0,
        compareAtCents: null,
        lineTotalCents: 0,
        stock: 0,
      };
    }
    const unit = v.price_cents ?? v.product.price_cents;
    const quantity = Math.min(line.quantity, v.stock, MAX_QUANTITY);
    const status: LineStatus = v.stock <= 0 ? "out_of_stock" : quantity < line.quantity ? "adjusted" : "ok";
    const image = [...v.product.images].sort((a, b) => a.sort_order - b.sort_order)[0];
    return {
      variantId: v.id,
      requestedQuantity: line.quantity,
      quantity,
      status,
      productId: v.product.id,
      slug: v.product.slug,
      name: v.product.name,
      variantName: v.name === "Default" ? "" : v.name,
      sku: v.sku,
      imageUrl: image?.url ?? null,
      imageAlt: image?.alt || v.product.name,
      unitPriceCents: unit,
      compareAtCents: v.product.compare_at_cents,
      lineTotalCents: unit * quantity,
      stock: v.stock,
    };
  });

  return {
    lines: priced,
    itemCount: priced.reduce((n, l) => n + l.quantity, 0),
    subtotalCents: priced.reduce((n, l) => n + l.lineTotalCents, 0),
    hasIssues: priced.some((l) => l.status !== "ok"),
  };
}

export async function getCart(): Promise<PricedCart> {
  return priceLines(await readCartLines());
}

/** Count of units in the cart, for the header badge (no pricing lookup). */
export async function getCartCount(): Promise<number> {
  const lines = await readCartLines();
  return lines.reduce((n, l) => n + l.quantity, 0);
}
