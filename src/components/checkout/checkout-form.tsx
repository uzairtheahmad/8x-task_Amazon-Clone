"use client";

import Image from "next/image";
import { useActionState, useState } from "react";
import { startCheckout } from "@/app/checkout/actions";
import { OrderSummary } from "@/components/cart/order-summary";
import { LockIcon } from "@/components/icons";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { COUNTRIES, type CheckoutFields, type CheckoutState } from "@/lib/checkout-schema";
import { useFocusFirstError } from "@/hooks/use-focus-first-error";
import { formatPrice } from "@/lib/money";
import { SHIPPING_METHODS, shippingCents, type ShippingMethod } from "@/lib/shipping";

export type CheckoutLine = {
  variantId: string;
  name: string;
  variantName: string;
  quantity: number;
  lineTotalCents: number;
  imageUrl: string | null;
};

export function CheckoutForm({
  lines,
  itemCount,
  subtotalCents,
  defaults,
  signedIn,
}: {
  lines: CheckoutLine[];
  itemCount: number;
  subtotalCents: number;
  defaults: { email: string; name: string };
  signedIn: boolean;
}) {
  const [state, action, pending] = useActionState<CheckoutState, FormData>(startCheckout, { status: "idle" });
  const [method, setMethod] = useState<ShippingMethod>((state.values?.shippingMethod as ShippingMethod) || "standard");
  const formRef = useFocusFirstError(state);
  // Fields edited since the last submit no longer show their old error.
  const [edited, setEdited] = useState<Set<string>>(new Set());
  const [seenState, setSeenState] = useState(state);
  if (seenState !== state) {
    setSeenState(state);
    setEdited(new Set());
  }
  const v = (f: CheckoutFields) => state.values?.[f];
  const err = (f: CheckoutFields) => (edited.has(f) ? undefined : state.fieldErrors?.[f]);

  const ship = shippingCents(method, subtotalCents);

  const input = (id: CheckoutFields, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input
      id={id}
      name={id}
      defaultValue={v(id) ?? (id === "email" ? defaults.email : id === "name" ? defaults.name : "")}
      aria-invalid={err(id) ? true : undefined}
      aria-describedby={err(id) ? `${id}-error` : undefined}
      className="input"
      {...props}
    />
  );

  return (
    <form
      ref={formRef}
      action={action}
      noValidate
      onChange={(e) => {
        const name = (e.target as unknown as HTMLInputElement).name;
        if (name && state.fieldErrors?.[name as CheckoutFields] && !edited.has(name)) {
          setEdited((prev) => new Set(prev).add(name));
        }
      }}
      className="grid items-start gap-8 lg:grid-cols-[1fr_380px]"
    >
      <div className="space-y-8">
        {state.status === "error" && state.message && (
          <Notice tone="error" title={state.message} live />
        )}

        <fieldset className="card space-y-4 p-5 sm:p-6">
          <legend className="float-left mb-2 w-full text-lg font-bold">Contact</legend>
          <Field id="email" label="Email" error={err("email")} hint={signedIn ? undefined : "We'll send your receipt here. You can look up the order later with this email."}>
            {input("email", { type: "email", autoComplete: "email", required: true, readOnly: signedIn && !!defaults.email, "aria-describedby": err("email") ? "email-error" : signedIn ? undefined : "email-hint" })}
          </Field>
          <Field id="phone" label="Phone" optional error={err("phone")}>
            {input("phone", { type: "tel", autoComplete: "tel" })}
          </Field>
        </fieldset>

        <fieldset className="card space-y-4 p-5 sm:p-6">
          <legend className="float-left mb-2 w-full text-lg font-bold">Shipping address</legend>
          <Field id="name" label="Full name" error={err("name")}>
            {input("name", { autoComplete: "name", required: true })}
          </Field>
          <Field id="country" label="Country" error={err("country")}>
            <select id="country" name="country" defaultValue={v("country") ?? "US"} autoComplete="country" className="input" aria-invalid={err("country") ? true : undefined}>
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field id="line1" label="Street address" error={err("line1")}>
            {input("line1", { autoComplete: "address-line1", required: true })}
          </Field>
          <Field id="line2" label="Apartment, suite, etc." optional error={err("line2")}>
            {input("line2", { autoComplete: "address-line2" })}
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field id="city" label="City" error={err("city")}>
              {input("city", { autoComplete: "address-level2", required: true })}
            </Field>
            <Field id="state" label="State / region" error={err("state")}>
              {input("state", { autoComplete: "address-level1", required: true })}
            </Field>
            <Field id="postalCode" label="Postal code" error={err("postalCode")}>
              {input("postalCode", { autoComplete: "postal-code", required: true })}
            </Field>
          </div>
        </fieldset>

        <fieldset className="card p-5 sm:p-6">
          <legend className="float-left mb-4 w-full text-lg font-bold">Delivery</legend>
          <div className="space-y-3">
            {(Object.keys(SHIPPING_METHODS) as ShippingMethod[]).map((m) => {
              const cost = shippingCents(m, subtotalCents);
              return (
                <label
                  key={m}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 p-4 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand ${method === m ? "border-brand bg-brand-soft" : "border-line"}`}
                >
                  <input
                    type="radio"
                    name="shippingMethod"
                    value={m}
                    checked={method === m}
                    onChange={() => setMethod(m)}
                    className="size-4 accent-brand"
                  />
                  <span className="flex-1">
                    <span className="block font-semibold">{SHIPPING_METHODS[m].label}</span>
                    <span className="text-sm text-muted">{SHIPPING_METHODS[m].detail}</span>
                  </span>
                  <span className="font-bold">{cost === 0 ? "Free" : formatPrice(cost)}</span>
                </label>
              );
            })}
          </div>
          {err("shippingMethod") && <p className="mt-2 text-sm font-medium text-danger">{err("shippingMethod")}</p>}
        </fieldset>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-4">
        <OrderSummary
          itemCount={itemCount}
          subtotalCents={subtotalCents}
          shipping={{ label: "Shipping", cents: ship, hint: SHIPPING_METHODS[method].label }}
          totalCents={subtotalCents + ship}
          totalLabel="Total to pay"
          note={
            <>
              You&apos;ll enter card details on Stripe&apos;s secure page next. <strong>This store runs in Stripe test mode:</strong> use the test card
              4242 4242 4242 4242. No real money is charged.
            </>
          }
        >
          <ul className="max-h-72 space-y-3 overflow-y-auto border-y border-line py-4" aria-label="Items in this order">
            {lines.map((l) => (
              <li key={l.variantId} className="flex items-center gap-3 text-sm">
                <span className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-surface">
                  {l.imageUrl && <Image src={l.imageUrl} alt="" fill sizes="48px" className="object-cover mix-blend-multiply" />}
                  <span className="absolute -top-1 -right-1 flex min-w-5 items-center justify-center rounded-full bg-muted px-1 text-[11px] leading-5 font-bold text-white">
                    {l.quantity}
                  </span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-1 font-semibold">{l.name}</span>
                  {l.variantName && <span className="text-xs text-muted">{l.variantName}</span>}
                  <span className="sr-only">, quantity {l.quantity}</span>
                </span>
                <span className="font-semibold">{formatPrice(l.lineTotalCents)}</span>
              </li>
            ))}
          </ul>
          <button type="submit" className="btn-primary w-full" disabled={pending}>
            <LockIcon size={18} />
            {pending ? "Preparing secure payment…" : `Pay ${formatPrice(subtotalCents + ship)} with Stripe`}
          </button>
        </OrderSummary>
      </aside>
    </form>
  );
}
