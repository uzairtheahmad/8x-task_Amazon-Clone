"use client";

import { useActionState } from "react";
import { lookupOrder, type LookupState } from "@/app/account/actions";
import { OrderStatusBadge } from "@/components/orders/order-status";
import { OrderTracking } from "@/components/orders/order-tracking";
import { Field, TextInput } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { useFocusFirstError } from "@/hooks/use-focus-first-error";
import { formatPrice } from "@/lib/money";

export function TrackOrderForm() {
  const [state, action, pending] = useActionState<LookupState, FormData>(lookupOrder, { status: "idle" });
  const formRef = useFocusFirstError(state);
  const order = state.order;
  return (
    <div className="space-y-6">
      <form ref={formRef} action={action} noValidate className="card space-y-4 p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="orderNumber" label="Order number" error={state.fieldErrors?.orderNumber} hint="For example SL-100123">
            <TextInput
              id="orderNumber"
              required
              autoCapitalize="characters"
              placeholder="SL-100123"
              defaultValue={state.values?.orderNumber}
              error={state.fieldErrors?.orderNumber}
              hint="For example SL-100123"
            />
          </Field>
          <Field id="email" label="Email used at checkout" error={state.fieldErrors?.email}>
            <TextInput id="email" type="email" autoComplete="email" required defaultValue={state.values?.email} error={state.fieldErrors?.email} />
          </Field>
        </div>
        {state.status === "error" && state.message && <Notice tone="error" title={state.message} live />}
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending ? "Finding your order…" : "Find order"}
        </button>
      </form>

      <div aria-live="polite">
        {order && (
          <div key={order.orderNumber} className="space-y-6">
            <OrderTracking order={order} initialNow={state.checkedAt ?? order.createdAt} />
            <div className="card animate-fade-up space-y-4 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold">Order {order.orderNumber}</h2>
                <OrderStatusBadge order={order} />
              </div>
              <ul className="divide-y divide-line text-sm">
                {order.items.map((i) => (
                  <li key={i.id} className="flex justify-between gap-4 py-2">
                    <span>
                      {i.quantity} × {i.productName}
                      {i.variantName && i.variantName !== "Default" ? ` (${i.variantName})` : ""}
                    </span>
                    <span className="font-semibold">{formatPrice(i.lineTotalCents)}</span>
                  </li>
                ))}
              </ul>
              <p className="flex justify-between border-t border-line pt-3 font-bold">
                <span>Total</span>
                <span>{formatPrice(order.totalCents)}</span>
              </p>
              <p className="text-sm">
                <span className="font-bold">Delivering to</span>{" "}
                <span className="text-muted">
                  {order.shippingName}, {order.shippingAddress.line1}, {order.shippingAddress.city}
                  {order.shippingAddress.state ? `, ${order.shippingAddress.state}` : ""} {order.shippingAddress.postalCode}
                </span>
              </p>
              <p className="text-xs text-muted">Payments are processed in Stripe test mode: no real charge is made.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
