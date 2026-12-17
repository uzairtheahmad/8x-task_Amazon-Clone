"use client";

import Image from "next/image";
import { useState } from "react";

export function Gallery({ images, name, badge }: { images: { url: string; alt: string }[]; name: string; badge?: number }) {
  const [active, setActive] = useState(0);
  const current = images[active];
  return (
    <div>
      <div className="relative aspect-square overflow-hidden rounded-2xl border border-line bg-surface">
        {current ? (
          <Image src={current.url} alt={current.alt || name} fill priority sizes="(min-width: 1024px) 560px, 100vw" className="object-cover mix-blend-multiply" />
        ) : (
          <div className="flex h-full items-center justify-center text-muted">No image available</div>
        )}
        {badge ? (
          <span className="absolute top-0 right-0 flex h-14 w-14 flex-col items-center justify-center rounded-bl-2xl bg-brand text-sm leading-tight font-bold text-white">
            {badge}%<span className="text-xs">OFF</span>
          </span>
        ) : null}
      </div>
      {images.length > 1 && (
        <ul className="mt-3 flex gap-3" aria-label="Product images">
          {images.map((img, i) => (
            <li key={img.url}>
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-label={`Show image ${i + 1} of ${images.length}`}
                aria-pressed={i === active}
                className={`relative block size-20 overflow-hidden rounded-xl border-2 bg-surface ${i === active ? "border-brand" : "border-line hover:border-brand/50"}`}
              >
                <Image src={img.url} alt="" fill sizes="80px" className="object-cover mix-blend-multiply" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
