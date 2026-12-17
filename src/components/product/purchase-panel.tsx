"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { addToCart, type CartActionState } from "@/app/cart/actions";
import { CartIcon } from "@/components/icons";
import { QuantityStepper } from "@/components/quantity-stepper";
import { Notice } from "@/components/ui/notice";
import { MAX_QUANTITY } from "@/lib/limits";
import type { Variant } from "@/lib/catalog";

export function PurchasePanel({ variants, optionLabel }: { variants: Variant[]; optionLabel: string }) {
  const firstAvailable = variants.find((v) => v.stock > 0) ?? variants[0];
  const [variantId, setVariantId] = useState(firstAvailable?.id);
  const [quantity, setQuantity] = useState(1);
  const [state, action, pending] = useActionState<CartActionState, FormData>(addToCart, { status: "idle", message: "" });

  const variant = variants.find((v) => v.id === variantId) ?? firstAvailable;
  const soldOut = !variant || variant.stock <= 0;
  const max = Math.max(1, Math.min(variant?.stock ?? 1, MAX_QUANTITY));
  const showChoices = variants.length > 1;

  return (
    <form action={action} className="space-y-5">
      {showChoices && (
        <fieldset>
          <legend className="mb-2 text-sm font-bold">
            {optionLabel}: <span className="font-semibold text-muted">{variant?.name}</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {variants.map((v) => {
              const out = v.stock <= 0;
              return (
                <label
                  key={v.id}
                  className={`relative inline-flex min-h-11 cursor-pointer items-center rounded-lg border-2 px-4 text-sm font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand ${
                    v.id === variantId ? "border-brand bg-brand-soft text-brand" : "border-line hover:border-brand/50"
                  } ${out ? "cursor-not-allowed text-muted line-through opacity-60" : ""}`}
                >
                  <input
                    type="radio"
                    name="variantChoice"
                    value={v.id}
                    checked={v.id === variantId}
                    disabled={out}
                    onChange={() => {
                      setVariantId(v.id);
                      setQuantity((q) => Math.min(q, Math.max(1, Math.min(v.stock, MAX_QUANTITY))));
                    }}
                    className="sr-only"
                  />
                  {v.name}
                  {out && <span className="sr-only"> (out of stock)</span>}
                </label>
              );
            })}
          </div>
        </fieldset>
      )}
      <input type="hidden" name="variantId" value={variant?.id ?? ""} />

      <p className={`text-sm font-bold ${soldOut ? "text-danger" : variant.stock <= 5 ? "text-[#b54708]" : "text-save"}`}>
        {soldOut ? "Out of stock" : variant.stock <= 5 ? `Only ${variant.stock} left in stock, order soon` : "In stock"}
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <QuantityStepper id="qty" value={quantity} max={max} onChange={setQuantity} disabled={soldOut} />
        <button type="submit" className="btn-primary min-w-48 flex-1 sm:flex-none" disabled={soldOut || pending}>
          <CartIcon size={18} />
          {pending ? "Adding…" : soldOut ? "Out of stock" : "Add to cart"}
        </button>
      </div>

      <div aria-live="polite">
        {state.status === "success" && (
          <Notice tone="success" title={state.message} key={state.at}>
            <Link href="/cart">View cart and check out</Link>
          </Notice>
        )}
        {state.status === "error" && (
          <Notice tone="error" key={state.at}>
            {state.message}
          </Notice>
        )}
      </div>
    </form>
  );
}
