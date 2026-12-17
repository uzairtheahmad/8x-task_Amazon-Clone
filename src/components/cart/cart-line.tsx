"use client";

import Image from "next/image";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { updateCartItem, type CartActionState } from "@/app/cart/actions";
import { TrashIcon } from "@/components/icons";
import { QuantityStepper } from "@/components/quantity-stepper";
import { MAX_QUANTITY } from "@/lib/limits";
import { formatPrice } from "@/lib/money";
import type { PricedLine } from "@/lib/cart";

export function CartLineRow({ line }: { line: PricedLine }) {
  const [state, action, pending] = useActionState<CartActionState, FormData>(updateCartItem, { status: "idle", message: "" });
  const serverQty = Math.max(1, line.quantity || line.requestedQuantity);
  const [qty, setQty] = useState(serverQty);
  const [syncedQty, setSyncedQty] = useState(serverQty);
  const form = useRef<HTMLFormElement>(null);
  const max = Math.max(1, Math.min(line.stock, MAX_QUANTITY));
  const buyable = line.status === "ok" || line.status === "adjusted";

  // When the server's quantity changes (after an update or a stock cap), show it.
  if (syncedQty !== serverQty) {
    setSyncedQty(serverQty);
    setQty(serverQty);
  }

  // Submit quantity changes after a short pause so rapid clicks become one update.
  useEffect(() => {
    if (qty === serverQty) return;
    const t = setTimeout(() => form.current?.requestSubmit(), 450);
    return () => clearTimeout(t);
  }, [qty, serverQty]);

  const title = line.slug ? (
    <Link href={`/p/${line.slug}`} className="hover:text-brand">
      {line.name}
    </Link>
  ) : (
    line.name
  );

  return (
    <li className={`flex gap-4 py-5 ${pending ? "opacity-70" : ""}`} aria-busy={pending}>
      <div className="relative size-24 shrink-0 overflow-hidden rounded-xl bg-surface sm:size-28">
        {line.imageUrl && <Image src={line.imageUrl} alt={line.imageAlt} fill sizes="112px" className="object-cover mix-blend-multiply" />}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:justify-between">
        <div className="min-w-0">
          <h3 className="font-semibold">{title}</h3>
          {line.variantName && line.variantName !== "Default" && <p className="text-sm text-muted">{line.variantName}</p>}
          <p className="mt-1 text-sm text-muted">
            {formatPrice(line.unitPriceCents)} each
            {line.compareAtCents && line.compareAtCents > line.unitPriceCents && (
              <s className="ml-2">{formatPrice(line.compareAtCents)}</s>
            )}
          </p>
          {line.status === "adjusted" && (
            <p className="mt-1 text-sm font-semibold text-[#b54708]">
              Only {line.quantity} available. Quantity reduced from {line.requestedQuantity}.
            </p>
          )}
          {line.status === "out_of_stock" && <p className="mt-1 text-sm font-semibold text-danger">Out of stock. Remove it to check out.</p>}
          {line.status === "unavailable" && <p className="mt-1 text-sm font-semibold text-danger">No longer available. Remove it to check out.</p>}

          <form ref={form} action={action} className="mt-3 flex flex-wrap items-center gap-3">
            <input type="hidden" name="variantId" value={line.variantId} />
            {buyable ? (
              <QuantityStepper id={`qty-${line.variantId}`} value={qty} max={max} onChange={setQty} label={`Quantity of ${line.name}`} />
            ) : null}
            <button
              type="submit"
              name="intent"
              value="remove"
              formNoValidate
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-muted hover:text-danger"
            >
              <TrashIcon size={16} />
              Remove<span className="sr-only"> {line.name}</span>
            </button>
          </form>
          <p aria-live="polite" className="mt-1 text-sm">
            {state.status === "error" && <span className="font-semibold text-danger">{state.message}</span>}
          </p>
        </div>
        <p className="font-bold sm:text-right">
          <span className="sr-only">Line total: </span>
          {buyable ? formatPrice(line.lineTotalCents) : "—"}
        </p>
      </div>
    </li>
  );
}
