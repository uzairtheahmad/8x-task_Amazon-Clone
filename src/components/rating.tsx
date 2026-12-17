import { StarIcon } from "@/components/icons";

export function Rating({ value, count, size = 14 }: { value: number; count?: number; size?: number }) {
  const label = `Rated ${value.toFixed(1)} out of 5${count !== undefined ? `, ${count.toLocaleString("en-US")} reviews` : ""}`;
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted" role="img" aria-label={label}>
      <span className="inline-flex" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <StarIcon key={i} size={size} filled={Math.max(0, Math.min(1, value - i))} />
        ))}
      </span>
      {count !== undefined && <span aria-hidden="true">({count.toLocaleString("en-US")})</span>}
    </span>
  );
}
