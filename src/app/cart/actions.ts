"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { MAX_LINE_QUANTITY, readCartLines, writeCartLines } from "@/lib/cart";
import { createPublicClient } from "@/lib/supabase/public";

export type CartActionState = {
  status: "idle" | "success" | "error";
  message: string;
  /** Changes on every submission so the UI can re-announce the same message. */
  at?: number;
};

const lineSchema = z.object({
  variantId: z.uuid({ message: "Please choose an option." }),
  quantity: z.coerce
    .number({ message: "Enter a quantity." })
    .int("Quantity must be a whole number.")
    .min(0, "Quantity can't be negative.")
    .max(MAX_LINE_QUANTITY, `You can buy up to ${MAX_LINE_QUANTITY} of an item.`),
});

async function liveStock(variantId: string) {
  const { data, error } = await createPublicClient()
    .from("product_variants")
    .select("stock, product:products(name)")
    .eq("id", variantId)
    .maybeSingle<{ stock: number; product: { name: string } | null }>();
  if (error) {
    console.error("[cart] stock check failed:", error.message);
    throw new Error("stock check failed");
  }
  return data && data.product ? { stock: data.stock, name: data.product.name } : null;
}

const GENERIC_ERROR = "We couldn't update your cart. Please try again.";

export async function addToCart(_prev: CartActionState, formData: FormData): Promise<CartActionState> {
  const parsed = lineSchema.safeParse({ variantId: formData.get("variantId"), quantity: formData.get("quantity") ?? 1 });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0].message, at: Date.now() };
  const { variantId, quantity } = parsed.data;
  if (quantity < 1) return { status: "error", message: "Choose at least 1.", at: Date.now() };

  try {
    const item = await liveStock(variantId);
    if (!item) return { status: "error", message: "This item is no longer available.", at: Date.now() };
    if (item.stock <= 0) return { status: "error", message: "Sorry, this option is out of stock.", at: Date.now() };

    const lines = await readCartLines();
    const existing = lines.find((l) => l.variantId === variantId)?.quantity ?? 0;
    const cap = Math.min(item.stock, MAX_LINE_QUANTITY);
    if (existing >= cap) {
      return { status: "error", message: `You already have the maximum available (${cap}) in your cart.`, at: Date.now() };
    }
    const next = Math.min(existing + quantity, cap);
    await writeCartLines([...lines.filter((l) => l.variantId !== variantId), { variantId, quantity: next }]);
    refresh();
    const added = next - existing;
    const note = added < quantity ? ` Only ${added} more could be added because of limited stock.` : "";
    return { status: "success", message: `Added ${added} × ${item.name} to your cart.${note}`, at: Date.now() };
  } catch {
    return { status: "error", message: GENERIC_ERROR, at: Date.now() };
  }
}

export async function updateCartItem(_prev: CartActionState, formData: FormData): Promise<CartActionState> {
  const remove = formData.get("intent") === "remove";
  const parsed = lineSchema.safeParse({
    variantId: formData.get("variantId"),
    quantity: remove ? 0 : formData.get("quantity"),
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0].message, at: Date.now() };
  const { variantId, quantity } = parsed.data;

  try {
    const lines = await readCartLines();
    if (quantity === 0) {
      await writeCartLines(lines.filter((l) => l.variantId !== variantId));
      refresh();
      return { status: "success", message: "Item removed from your cart.", at: Date.now() };
    }
    const item = await liveStock(variantId);
    if (!item || item.stock <= 0) {
      return { status: "error", message: "This item is out of stock. Remove it to continue.", at: Date.now() };
    }
    const next = Math.min(quantity, item.stock);
    await writeCartLines(lines.map((l) => (l.variantId === variantId ? { variantId, quantity: next } : l)));
    refresh();
    return next < quantity
      ? { status: "error", message: `Only ${item.stock} available, so the quantity was set to ${next}.`, at: Date.now() }
      : { status: "success", message: "Cart updated.", at: Date.now() };
  } catch {
    return { status: "error", message: GENERIC_ERROR, at: Date.now() };
  }
}
