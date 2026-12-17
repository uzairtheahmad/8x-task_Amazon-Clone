"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "@/components/icons";
import type { Department } from "@/lib/catalog";

/**
 * Department pills with dropdowns of subcategories. The row scrolls sideways
 * on small screens, so the open menu is positioned outside the scroller.
 */
export function CategoryNav({ departments }: { departments: Department[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState<number | null>(null);
  const [left, setLeft] = useState(0);
  const wrapper = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const menuId = useId();

  const activeSlug = pathname.startsWith("/c/") ? pathname.split("/")[2] : null;
  const activeIndex = departments.findIndex(
    (d) => d.slug === activeSlug || d.children.some((c) => c.slug === activeSlug),
  );

  // Close the menu after navigating.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(null);
  }

  useEffect(() => {
    if (open === null) return;
    const onPointer = (e: PointerEvent) => {
      if (!wrapper.current?.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        buttons.current[open]?.focus();
        setOpen(null);
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggle(i: number) {
    if (open === i) return setOpen(null);
    const button = buttons.current[i];
    const box = wrapper.current;
    if (button && box) {
      const b = button.getBoundingClientRect();
      const w = box.getBoundingClientRect();
      const menuWidth = 240;
      setLeft(Math.max(0, Math.min(b.left - w.left, w.width - menuWidth)));
    }
    setOpen(i);
  }

  const current = open !== null ? departments[open] : null;

  return (
    <div ref={wrapper} className="relative">
      <ul className="no-scrollbar flex gap-2.5 overflow-x-auto py-3" onScroll={() => setOpen(null)}>
        {departments.map((d, i) => {
          const active = i === activeIndex;
          return (
            <li key={d.id} className="shrink-0">
              <button
                ref={(el) => {
                  buttons.current[i] = el;
                }}
                type="button"
                onClick={() => toggle(i)}
                aria-expanded={open === i}
                aria-controls={open === i ? menuId : undefined}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold whitespace-nowrap transition-colors ${
                  active ? "bg-brand text-white hover:bg-brand-dark" : "bg-sky text-ink hover:bg-brand-soft"
                }`}
              >
                {d.name}
                <ChevronDown size={14} className={`transition-transform ${open === i ? "rotate-180" : ""} ${active ? "" : "text-brand"}`} />
              </button>
            </li>
          );
        })}
      </ul>
      {current && (
        <div
          id={menuId}
          className="absolute top-full z-40 w-60 animate-fade-up rounded-xl border border-line bg-white p-2 shadow-xl [animation-duration:200ms]"
          style={{ left }}
        >
          <p className="px-3 pt-1 pb-2 text-xs font-bold tracking-wide text-muted uppercase">{current.name}</p>
          <ul>
            <li>
              <Link href={`/c/${current.slug}`} className="block rounded-lg px-3 py-2.5 text-sm font-bold text-brand hover:bg-sky">
                Shop all {current.name}
              </Link>
            </li>
            {current.children.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/c/${c.slug}`}
                  className="block rounded-lg px-3 py-2.5 text-sm text-ink transition-colors hover:bg-sky hover:text-brand"
                  aria-current={c.slug === activeSlug ? "page" : undefined}
                >
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function CategoryNavFallback({ departments }: { departments: Department[] }) {
  return (
    <ul className="no-scrollbar flex gap-2.5 overflow-x-auto py-3">
      {departments.map((d) => (
        <li key={d.id} className="shrink-0">
          <Link
            href={`/c/${d.slug}`}
            className="inline-flex min-h-10 items-center rounded-full bg-sky px-4 text-[13px] font-semibold whitespace-nowrap transition-colors hover:bg-brand-soft hover:text-brand"
          >
            {d.name}
          </Link>
        </li>
      ))}
    </ul>
  );
}
