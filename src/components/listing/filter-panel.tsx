"use client";

import { useId, useState, type ReactNode } from "react";
import { FilterIcon } from "@/components/icons";

/** Collapsible on small screens, always open from the lg breakpoint. Renders its form once. */
export function FilterPanel({ activeCount, children }: { activeCount: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="card lg:border-0 lg:bg-transparent">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={id}
        className="flex min-h-12 w-full items-center gap-2 rounded-2xl px-4 font-bold hover:bg-sky lg:hidden"
      >
        <FilterIcon className="text-brand" />
        Filters
        {activeCount > 0 && (
          <span className="rounded-full bg-brand px-2 text-xs leading-5 text-white">{activeCount}</span>
        )}
        <span className="ml-auto text-sm font-semibold text-brand">{open ? "Hide" : "Show"}</span>
      </button>
      <div id={id} className={`${open ? "block animate-fade-in" : "hidden"} border-t border-line p-4 lg:block lg:border-0 lg:p-0`}>
        {children}
      </div>
    </div>
  );
}
