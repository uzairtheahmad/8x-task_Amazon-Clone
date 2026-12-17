"use client";

import Link from "next/link";
import { useRef } from "react";
import { ChevronDown, CloseIcon, MenuIcon } from "@/components/icons";
import type { Department } from "@/lib/catalog";

/** Full category navigation in a modal side panel (native <dialog>: focus trap + Esc). */
export function MenuDrawer({ departments }: { departments: Department[] }) {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-sky text-brand hover:bg-brand-soft"
        aria-label="Open menu"
        aria-haspopup="dialog"
      >
        <MenuIcon size={22} />
      </button>
      <dialog
        ref={dialog}
        aria-label="Shop by department"
        onClick={(e) => {
          // Close on backdrop click, or when a link inside is followed.
          if (e.target === dialog.current || (e.target as HTMLElement).closest("a")) dialog.current?.close();
        }}
        className="m-0 h-dvh max-h-none w-[min(22rem,88vw)] max-w-none bg-white p-0 shadow-2xl backdrop:bg-black/40 open:animate-slide-in-left open:backdrop:animate-fade-in"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <p className="text-lg font-extrabold text-brand">Shop by department</p>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="flex size-11 items-center justify-center rounded-lg text-muted hover:bg-sky hover:text-ink"
            aria-label="Close menu"
          >
            <CloseIcon />
          </button>
        </div>
        <nav aria-label="All departments" className="px-3 py-3">
          <ul className="space-y-1">
            {departments.map((d) => (
              <li key={d.id}>
                <details className="group rounded-lg [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-lg px-3 font-semibold hover:bg-sky">
                    {d.name}
                    <ChevronDown size={18} className="text-brand transition-transform group-open:rotate-180" />
                  </summary>
                  <ul className="mt-1 mb-2 ml-3 border-l border-line pl-2">
                    <li>
                      <Link href={`/c/${d.slug}`} className="flex min-h-10 items-center rounded-lg px-3 text-sm font-bold text-brand hover:bg-sky">
                        Shop all {d.name}
                      </Link>
                    </li>
                    {d.children.map((c) => (
                      <li key={c.id}>
                        <Link href={`/c/${c.slug}`} className="flex min-h-10 items-center rounded-lg px-3 text-sm hover:bg-sky">
                          {c.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            ))}
          </ul>
          <ul className="mt-4 space-y-1 border-t border-line pt-4 text-sm font-semibold">
            <li><Link href="/search?deals=1" className="flex min-h-11 items-center rounded-lg px-3 hover:bg-sky">All offers</Link></li>
            <li><Link href="/orders/track" className="flex min-h-11 items-center rounded-lg px-3 hover:bg-sky">Track your order</Link></li>
            <li><Link href="/account" className="flex min-h-11 items-center rounded-lg px-3 hover:bg-sky">Your account</Link></li>
            <li><Link href="/cart" className="flex min-h-11 items-center rounded-lg px-3 hover:bg-sky">Cart</Link></li>
          </ul>
        </nav>
      </dialog>
    </>
  );
}
