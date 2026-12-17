"use client";

import { Children, useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Horizontally scrolling row with snap points and page dots, as used by the
 * "Top Electronics Brands" carousel. Works with touch, trackpad, mouse (dots)
 * and keyboard (Tab into cards scrolls them into view).
 */
export function ScrollRow({ children, label }: { children: ReactNode; label: string }) {
  const ref = useRef<HTMLUListElement>(null);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(0);
  const items = Children.toArray(children);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const p = Math.max(1, Math.round(el.scrollWidth / el.clientWidth));
      setPages(p);
      setPage(Math.min(p - 1, Math.round(el.scrollLeft / el.clientWidth)));
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <div>
      <ul
        ref={ref}
        aria-label={label}
        className="no-scrollbar -mx-1 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-1 pb-2"
      >
        {items.map((child, i) => (
          <li key={i} className="w-[85%] shrink-0 snap-start sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.7rem)]">
            {child}
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <div className="mt-4 flex justify-center">
          {Array.from({ length: pages }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Show page ${i + 1} of ${pages}`}
              aria-current={i === page ? "true" : undefined}
              onClick={() => ref.current?.scrollTo({ left: i * ref.current.clientWidth, behavior: "smooth" })}
              className="group flex h-6 min-w-6 items-center justify-center"
            >
              <span className={`block h-1.5 rounded-full transition-all ${i === page ? "w-6 bg-brand" : "w-1.5 bg-line group-hover:w-3 group-hover:bg-brand/60"}`} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
