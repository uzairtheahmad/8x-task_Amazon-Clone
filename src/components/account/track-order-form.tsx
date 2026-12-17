"use client";

import Link from "next/link";
import { useActionState, useRef } from "react";
import { lookupOrder, type LookupState } from "@/app/account/actions";
import { OrderTracking, OrderTrackingSkeleton } from "@/components/orders/order-tracking";
import { TrackedOrderSummary } from "@/components/orders/tracked-order-summary";
import { Field, TextInput } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { useFocusFirstError } from "@/hooks/use-focus-first-error";
import { SAMPLE_ORDER_EMAIL, SAMPLE_ORDER_NUMBER } from "@/lib/sample-order";

export function TrackOrderForm() {
  const [state, action, pending] = useActionState<LookupState, FormData>(lookupOrder, { status: "idle" });
  const formRef = useFocusFirstError(state);
  const numberRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const order = state.order;

  function fillSample() {
    if (numberRef.current) numberRef.current.value = SAMPLE_ORDER_NUMBER;
    if (emailRef.current) emailRef.current.value = SAMPLE_ORDER_EMAIL;
    formRef.current?.requestSubmit();
  }

  return (
    <div className="space-y-6">
      <form ref={formRef} action={action} noValidate className="card space-y-4 p-5 sm:p-6" aria-busy={pending}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="orderNumber" label="Order number" error={state.fieldErrors?.orderNumber} hint="Starts with SL-, for example SL-100123">
            <TextInput
              ref={numberRef}
              id="orderNumber"
              required
              autoCapitalize="characters"
              autoComplete="off"
              placeholder="SL-100123"
              defaultValue={state.values?.orderNumber}
              error={state.fieldErrors?.orderNumber}
              hint="Starts with SL-, for example SL-100123"
            />
          </Field>
          <Field id="email" label="Email used at checkout" error={state.fieldErrors?.email}>
            <TextInput
              ref={emailRef}
              id="email"
              type="email"
              autoComplete="email"
              required
              defaultValue={state.values?.email}
              error={state.fieldErrors?.email}
            />
          </Field>
        </div>
        {state.status === "error" && state.message && (
          <Notice tone="error" title={state.message} live>
            {state.notFound && (
              <>
                Order numbers are shown on the confirmation page after checkout, and the email must be the one entered at checkout.
                If you were signed in when you ordered, <Link href="/account">your account</Link> lists every order.
              </>
            )}
          </Notice>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn-primary" disabled={pending}>
            {pending ? "Finding your order…" : "Find order"}
          </button>
          <button type="button" className="btn-secondary" onClick={fillSample} disabled={pending}>
            Try the sample order
          </button>
        </div>
        <p className="text-xs text-muted">
          <span className="mr-1.5 inline-flex rounded-full bg-[#fffaeb] px-2 py-0.5 font-bold text-[#b54708]">Demo</span>
          The sample uses order number <span className="font-mono text-ink">{SAMPLE_ORDER_NUMBER}</span> and email{" "}
          <span className="font-mono text-ink">{SAMPLE_ORDER_EMAIL}</span>. It&apos;s made-up data, not a real order.
        </p>
      </form>

      <div aria-live="polite">
        {pending ? (
          <OrderTrackingSkeleton />
        ) : (
          order && (
            <div key={order.orderNumber} className="space-y-6">
              {state.sample && (
                <Notice tone="info" title="You're viewing a sample order">
                  This order doesn&apos;t exist: it shows how tracking looks for a parcel that&apos;s on its way. Carrier updates
                  are simulated.
                </Notice>
              )}
              <OrderTracking order={order} initialNow={state.checkedAt ?? order.createdAt} />
              <TrackedOrderSummary order={order} sample={state.sample} />
            </div>
          )
        )}
      </div>
    </div>
  );
}
