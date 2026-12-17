"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AlertIcon, CheckIcon } from "@/components/icons";
import { buildTracking, STAGES, type TrackableOrder, type Tracking, type TrackingStage } from "@/lib/tracking";

/* ----------------------------------------------------------------- formatting */

const dayFmt = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });
const timeFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC" });
const fmtDay = (iso: string) => dayFmt.format(new Date(iso));
const fmtTime = (iso: string) => `${timeFmt.format(new Date(iso))} UTC`;

/* ----------------------------------------------------------- reduced motion */

function subscribeReducedMotion(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

/* ------------------------------------------------------------- route geometry */
// A gently winding road from the fulfilment centre (left) to the customer (right),
// as three cubic Bézier segments in a 1000 × 240 viewBox. Points along it are
// computed here (not with getPointAtLength) so server and client render alike.

type Pt = { x: number; y: number };
const SEGMENTS: [Pt, Pt, Pt, Pt][] = [
  [{ x: 70, y: 170 }, { x: 220, y: 170 }, { x: 240, y: 80 }, { x: 380, y: 95 }],
  [{ x: 380, y: 95 }, { x: 520, y: 110 }, { x: 540, y: 195 }, { x: 680, y: 165 }],
  [{ x: 680, y: 165 }, { x: 820, y: 135 }, { x: 850, y: 85 }, { x: 930, y: 85 }],
];
const ROUTE_D = `M70 170 ${SEGMENTS.map(([, a, b, c]) => `C${a.x} ${a.y} ${b.x} ${b.y} ${c.x} ${c.y}`).join(" ")}`;

function bezier([p0, p1, p2, p3]: [Pt, Pt, Pt, Pt], t: number): Pt {
  const u = 1 - t;
  return {
    x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
  };
}

const SAMPLES: { p: Pt; len: number }[] = (() => {
  const out: { p: Pt; len: number }[] = [];
  let len = 0;
  let prev: Pt | null = null;
  for (const seg of SEGMENTS) {
    for (let i = prev ? 1 : 0; i <= 80; i++) {
      const p = bezier(seg, i / 80);
      if (prev) len += Math.hypot(p.x - prev.x, p.y - prev.y);
      out.push({ p, len });
      prev = p;
    }
  }
  return out;
})();
const TOTAL = SAMPLES[SAMPLES.length - 1].len;

/** Point and heading (degrees) at fraction f (0..1) of the route's length. */
function pointAt(f: number): { x: number; y: number; angle: number } {
  const target = Math.min(1, Math.max(0, f)) * TOTAL;
  let i = SAMPLES.findIndex((s) => s.len >= target);
  if (i <= 0) i = 1;
  const a = SAMPLES[i - 1];
  const b = SAMPLES[i];
  const k = b.len === a.len ? 0 : (target - a.len) / (b.len - a.len);
  return {
    x: a.p.x + (b.p.x - a.p.x) * k,
    y: a.p.y + (b.p.y - a.p.y) * k,
    angle: (Math.atan2(b.p.y - a.p.y, b.p.x - a.p.x) * 180) / Math.PI,
  };
}

const STOPS = STAGES.map((_, i) => pointAt(i / (STAGES.length - 1)));

/* --------------------------------------------------------------- the journey */

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Animate a number towards `target`. Starts at 0 so the van drives in on load. */
function useDrivenProgress(target: number, reduced: boolean) {
  const [shown, setShown] = useState(0);
  const shownRef = useRef(0);
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    if (reduced) return;
    const from = shownRef.current;
    const distance = target - from;
    if (Math.abs(distance) < 0.0005) return;
    const duration = 900 + 1500 * Math.min(1, Math.abs(distance));
    let raf = 0;
    let start: number | null = null;
    const step = (now: number) => {
      start ??= now;
      const t = Math.min(1, (now - start) / duration);
      const v = from + distance * easeInOut(t);
      shownRef.current = v;
      setShown(v);
      setMoving(t < 1);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, reduced]);
  return reduced ? { shown: target, moving: false } : { shown, moving };
}

function DeliveryRoute({ tracking }: { tracking: Extract<Tracking, { kind: "journey" }> }) {
  const reduced = usePrefersReducedMotion();
  const { shown, moving } = useDrivenProgress(tracking.progress, reduced);
  const van = pointAt(shown);
  const tilt = Math.max(-14, Math.min(14, van.angle));
  const current = tracking.stages[tracking.currentIndex];
  const reachedStop = (i: number) => shown >= i / (STAGES.length - 1) - 0.002;

  return (
    <figure className="overflow-hidden rounded-2xl bg-linear-to-b from-sky to-white">
      <svg
        viewBox="0 0 1000 240"
        className="block h-auto w-full"
        role="img"
        aria-label={`Delivery progress: ${current.label}, stage ${tracking.currentIndex + 1} of ${STAGES.length}.`}
      >
        {/* scenery */}
        <g aria-hidden="true" className="text-brand/10" fill="currentColor">
          <circle cx="170" cy="60" r="34" />
          <circle cx="560" cy="58" r="24" />
          <circle cx="800" cy="200" r="30" />
        </g>

        {/* road */}
        <path d={ROUTE_D} fill="none" stroke="#dde7ee" strokeWidth="22" strokeLinecap="round" />
        <path d={ROUTE_D} fill="none" stroke="#fff" strokeWidth="2.5" strokeDasharray="14 14" strokeLinecap="round" />
        {/* travelled part */}
        <path
          d={ROUTE_D}
          fill="none"
          className="stroke-brand"
          strokeWidth="8"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="1 1"
          strokeDashoffset={1 - shown}
        />

        {/* fulfilment centre */}
        <g transform="translate(70 170)" aria-hidden="true">
          <rect x="-34" y="-74" width="68" height="44" rx="6" className="fill-navy" />
          <path d="M-40 -72 L0 -96 L40 -72 Z" className="fill-navy" />
          <rect x="-12" y="-52" width="24" height="22" rx="2" fill="#fff" opacity=".85" />
          <rect x="-26" y="-66" width="10" height="8" rx="1.5" fill="#fff" opacity=".5" />
          <rect x="16" y="-66" width="10" height="8" rx="1.5" fill="#fff" opacity=".5" />
        </g>

        {/* home */}
        <g transform="translate(930 85)" aria-hidden="true">
          <rect x="-26" y="-62" width="52" height="40" rx="4" className={tracking.delivered ? "fill-save" : "fill-brand"} />
          <path d="M-34 -58 L0 -86 L34 -58 Z" className={tracking.delivered ? "fill-save" : "fill-brand"} />
          <rect x="-8" y="-42" width="16" height="20" rx="2" fill="#fff" />
        </g>

        {/* stage stops */}
        {STOPS.map((p, i) => {
          const isCurrent = i === tracking.currentIndex && !tracking.delivered;
          const done = reachedStop(i);
          return (
            <g key={STAGES[i].id} transform={`translate(${p.x} ${p.y})`} aria-hidden="true">
              {isCurrent && done && <circle r="16" className="fill-brand/25 motion-safe:animate-ping" style={{ transformBox: "fill-box", transformOrigin: "center" }} />}
              <circle r="9" className={`transition-colors duration-500 ${done ? "fill-brand" : "fill-white"}`} stroke={done ? "#fff" : "#b8c7d3"} strokeWidth="3" />
            </g>
          );
        })}

        {/* the van */}
        <g transform={`translate(${van.x} ${van.y}) rotate(${tilt})`} aria-hidden="true">
          <g className={moving ? "van-bob" : undefined}>
            <g transform="translate(-34 -46)">
              <ellipse cx="34" cy="44" rx="30" ry="4" fill="#000" opacity=".12" />
              <rect x="0" y="6" width="44" height="30" rx="4" className="fill-brand" />
              <path d="M44 14 h12 l10 12 v10 h-22 z" className="fill-brand-dark" />
              <path d="M47 17 h8 l7 8 h-15 z" fill="#e6f4fa" />
              <rect x="6" y="14" width="22" height="4" rx="2" fill="#fff" opacity=".7" />
              <circle cx="14" cy="37" r="6.5" className="fill-navy" />
              <circle cx="14" cy="37" r="2.5" fill="#fff" />
              <circle cx="52" cy="37" r="6.5" className="fill-navy" />
              <circle cx="52" cy="37" r="2.5" fill="#fff" />
              {tracking.delivered && (
                <g transform="translate(22 -14)">
                  <circle r="11" className="fill-save" />
                  <path d="M-5 0 l3.5 3.5 l6.5 -7" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </g>
              )}
            </g>
          </g>
        </g>
      </svg>

      <figcaption className="grid grid-cols-2 gap-x-2 gap-y-1 px-4 pb-4 text-xs font-semibold text-muted sm:grid-cols-[1fr_auto_1fr] sm:px-6">
        <span className="col-span-2 text-center text-sm text-brand sm:col-span-1 sm:col-start-2 sm:row-start-1">
          Stage {tracking.currentIndex + 1} of {STAGES.length}: {current.label}
        </span>
        <span className="sm:col-start-1 sm:row-start-1">Fulfilment centre</span>
        <span className="text-right sm:col-start-3 sm:row-start-1">Your address</span>
      </figcaption>
    </figure>
  );
}

/* --------------------------------------------------------------- the timeline */

function Timeline({ stages }: { stages: TrackingStage[] }) {
  return (
    <ol className="relative" aria-label="Delivery timeline">
      {stages.map((s, i) => {
        const last = i === stages.length - 1;
        const isCurrent = s.state === "current";
        return (
          <li
            key={s.id}
            className="tracking-step relative flex gap-4 pb-6 last:pb-0"
            style={{ animationDelay: `${80 * i}ms` }}
            aria-current={isCurrent ? "step" : undefined}
          >
            {!last && (
              <span
                aria-hidden="true"
                className={`absolute top-8 left-[0.9375rem] h-[calc(100%-2rem)] w-0.5 ${s.state === "done" && stages[i + 1].state !== "upcoming" ? "bg-brand" : "bg-line"}`}
              />
            )}
            <span
              aria-hidden="true"
              className={`relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border-2 ${
                s.state === "done"
                  ? "border-brand bg-brand text-white"
                  : isCurrent
                    ? "border-brand bg-white text-brand"
                    : "border-line bg-white text-muted"
              }`}
            >
              {s.state === "done" ? (
                <CheckIcon size={16} />
              ) : isCurrent ? (
                <>
                  <span className="absolute inset-0 rounded-full bg-brand/20 motion-safe:animate-ping" />
                  <span className="size-2.5 rounded-full bg-brand" />
                </>
              ) : (
                <span className="size-2 rounded-full bg-line" />
              )}
            </span>
            <div className={`min-w-0 flex-1 pt-1 ${s.state === "upcoming" ? "text-muted" : ""}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
                <p className={`font-bold ${isCurrent ? "text-brand" : ""}`}>
                  {s.label}
                  {isCurrent && <span className="sr-only"> (current stage)</span>}
                </p>
                <p className="text-xs text-muted">
                  <time dateTime={s.at}>{s.state === "upcoming" ? `Expected ${fmtTime(s.at)}` : fmtTime(s.at)}</time>
                </p>
              </div>
              {s.state !== "upcoming" && (
                <p className="mt-0.5 text-sm text-muted">
                  {s.detail}
                  {s.location && <span className="block text-xs">{s.location}</span>}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/* ------------------------------------------------------------ the whole view */

function SimulatedNote() {
  return (
    <p className="flex gap-2 rounded-xl bg-surface px-4 py-3 text-xs text-muted">
      <AlertIcon size={16} className="mt-px shrink-0 text-brand" />
      <span>
        <strong className="text-ink">Simulated tracking.</strong> Shoplane isn&apos;t connected to a live carrier, so these
        updates are estimated from when your order was paid and the delivery method you chose. They move forward on their own.
      </span>
    </p>
  );
}

export function OrderTracking({ order, initialNow }: { order: TrackableOrder; initialNow: string }) {
  // Re-evaluate every 30 seconds so an open page moves on to the next stage by itself.
  const [now, setNow] = useState(() => new Date(initialNow));
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  const tracking = buildTracking(order, now);

  if (tracking.kind === "awaiting_payment") {
    return (
      <section className="card animate-fade-up p-5 sm:p-6" aria-labelledby="tracking-heading">
        <h2 id="tracking-heading" className="text-lg font-bold">
          Tracking starts once payment is confirmed
        </h2>
        <p className="mt-1 text-sm text-muted">
          We&apos;re waiting for Stripe to confirm this test payment. If you closed the payment page, this order will be
          cancelled automatically and nothing is charged.
        </p>
      </section>
    );
  }
  if (tracking.kind === "cancelled") {
    return (
      <section className="card animate-fade-up p-5 sm:p-6" aria-labelledby="tracking-heading">
        <h2 id="tracking-heading" className="text-lg font-bold">
          {tracking.reason === "payment_failed" ? "This order wasn't paid, so it won't ship" : "This order was cancelled"}
        </h2>
        <p className="mt-1 text-sm text-muted">There&apos;s nothing to track. No real charge was made for this order.</p>
      </section>
    );
  }

  return (
    <section className="card animate-fade-up overflow-hidden" aria-labelledby="tracking-heading">
      <div className="flex flex-wrap items-start justify-between gap-4 p-5 sm:p-6">
        <div>
          <p className="text-sm font-semibold text-brand">{tracking.headline}</p>
          <h2 id="tracking-heading" className="mt-0.5 text-2xl font-extrabold">
            {tracking.delivered ? `Delivered ${fmtDay(tracking.stages[6].at)}` : `Arriving ${fmtDay(tracking.estimatedArrival)}`}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {tracking.carrier} · Tracking number <span className="font-mono text-ink">{tracking.trackingNumber}</span>
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fffaeb] px-3 py-1 text-xs font-bold text-[#b54708]">
          Simulated
        </span>
      </div>

      <div className="px-3 sm:px-6">
        <DeliveryRoute tracking={tracking} />
      </div>

      <div className="grid gap-6 p-5 sm:p-6">
        <div aria-live="polite" className="sr-only">
          Current status: {tracking.stages[tracking.currentIndex].label}.
        </div>
        <Timeline stages={tracking.stages} />
        <SimulatedNote />
      </div>
    </section>
  );
}

/** Skeleton shown while an order's tracking loads. */
export function OrderTrackingSkeleton() {
  return (
    <div className="card overflow-hidden" aria-busy="true" aria-label="Loading tracking">
      <div className="space-y-2 p-6">
        <div className="h-4 w-24 animate-pulse rounded bg-surface" />
        <div className="h-7 w-64 max-w-full animate-pulse rounded bg-surface" />
        <div className="h-4 w-48 animate-pulse rounded bg-surface" />
      </div>
      <div className="mx-6 h-40 animate-pulse rounded-2xl bg-surface" />
      <div className="space-y-5 p-6">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex gap-4">
            <div className="size-8 animate-pulse rounded-full bg-surface" />
            <div className="h-8 flex-1 animate-pulse rounded bg-surface" />
          </div>
        ))}
      </div>
    </div>
  );
}
