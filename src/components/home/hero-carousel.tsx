"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "@/components/icons";

export type HeroSlide = {
  id: string;
  eyebrow: string;
  title: string;
  offer: string;
  href: string;
  cta: string;
  imageUrl: string;
  imageAlt: string;
};

/** Hero banner carousel: arrows, dots, swipe, autoplay that pauses on hover/focus and respects reduced motion. */
export function HeroCarousel({ slides }: { slides: HeroSlide[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [touchX, setTouchX] = useState<number | null>(null);
  const count = slides.length;
  const go = useCallback((i: number) => setIndex(((i % count) + count) % count), [count]);

  useEffect(() => {
    if (paused || count < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % count), 6000);
    return () => clearInterval(t);
  }, [paused, count]);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured offers"
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX === null) return;
        const dx = e.changedTouches[0].clientX - touchX;
        if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
        setTouchX(null);
      }}
    >
      <div className="relative overflow-hidden rounded-2xl bg-navy">
        <div className="flex transition-transform duration-500 ease-out" style={{ transform: `translateX(-${index * 100}%)` }}>
          {slides.map((s, i) => (
            <div
              key={s.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${count}`}
              aria-hidden={i !== index}
              inert={i !== index}
              className="relative grid min-h-[220px] w-full shrink-0 grid-cols-[1fr_auto] items-center gap-4 overflow-hidden px-6 py-8 sm:min-h-[260px] sm:px-16 lg:px-20"
            >
              <div aria-hidden="true" className="absolute -right-24 -bottom-40 size-[28rem] rounded-full bg-white/[0.04]" />
              <div aria-hidden="true" className="absolute top-1/2 -right-10 size-[20rem] -translate-y-1/2 rounded-full bg-white/[0.04]" />
              <div className="relative z-10 text-white">
                <p className="text-sm sm:text-xl">{s.eyebrow}</p>
                <h2 className="mt-2 text-2xl leading-tight font-extrabold tracking-tight sm:text-4xl lg:text-5xl">{s.title}</h2>
                <p className="mt-2 text-base sm:text-xl">{s.offer}</p>
                <Link
                  href={s.href}
                  className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-white px-5 text-sm font-bold text-navy hover:bg-brand-soft"
                >
                  {s.cta}
                </Link>
              </div>
              <div className="relative z-10 size-28 overflow-hidden rounded-2xl sm:size-48 lg:size-56">
                <Image
                  src={s.imageUrl}
                  alt={s.imageAlt}
                  fill
                  priority={i === 0}
                  sizes="(min-width: 1024px) 224px, (min-width: 640px) 192px, 112px"
                  className="object-cover"
                />
              </div>
            </div>
          ))}
        </div>
        <div className="absolute bottom-3 left-4 flex sm:left-14 lg:left-[4.5rem]">
          {slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => go(i)}
              aria-label={`Show slide ${i + 1}`}
              aria-current={i === index ? "true" : undefined}
              className="group flex h-6 min-w-6 items-center justify-center"
            >
              <span className={`block h-1.5 rounded-full transition-all duration-300 ${i === index ? "w-6 bg-white" : "w-1.5 bg-white/60 group-hover:w-3 group-hover:bg-white"}`} />
            </button>
          ))}
        </div>
      </div>
      {count > 1 && (
        <>
          <button
            type="button"
            onClick={() => go(index - 1)}
            aria-label="Previous slide"
            className="absolute top-1/2 left-0 hidden size-14 -translate-x-1/3 -translate-y-1/2 items-center justify-center rounded-full bg-white text-brand shadow-md hover:bg-sky sm:flex"
          >
            <ChevronLeft size={22} />
          </button>
          <button
            type="button"
            onClick={() => go(index + 1)}
            aria-label="Next slide"
            className="absolute top-1/2 right-0 hidden size-14 translate-x-1/3 -translate-y-1/2 items-center justify-center rounded-full bg-white text-brand shadow-md hover:bg-sky sm:flex"
          >
            <ChevronRight size={22} />
          </button>
        </>
      )}
    </section>
  );
}
