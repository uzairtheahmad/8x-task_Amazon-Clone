import { formatPrice } from "@/lib/money";

export function Price({
  cents,
  compareAtCents,
  size = "md",
}: {
  cents: number;
  compareAtCents?: number | null;
  size?: "md" | "lg";
}) {
  const onSale = !!compareAtCents && compareAtCents > cents;
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <span className={size === "lg" ? "text-3xl font-extrabold" : "text-[15px] font-bold"}>
        {onSale && <span className="sr-only">Sale price </span>}
        {formatPrice(cents)}
      </span>
      {onSale && (
        <s className={size === "lg" ? "text-base text-muted" : "text-sm text-muted"}>
          <span className="sr-only">Original price </span>
          {formatPrice(compareAtCents)}
        </s>
      )}
    </span>
  );
}
