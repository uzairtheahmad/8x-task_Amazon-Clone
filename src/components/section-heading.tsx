import Link from "next/link";
import { ChevronRight } from "@/components/icons";

/** "Grab the best deal on **Smartphones**  —  View All >" heading from the design. */
export function SectionHeading({
  id,
  lead,
  highlight,
  href,
  linkLabel = "View All",
}: {
  id: string;
  lead: string;
  highlight: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4 border-b border-line">
      <h2 id={id} className="-mb-px border-b-[3px] border-brand pb-3 text-lg font-bold text-muted sm:text-xl">
        {lead} <span className="text-brand">{highlight}</span>
      </h2>
      {href && (
        <Link
          href={href}
          className="mb-2 inline-flex min-h-7 shrink-0 items-center gap-1 py-1 text-sm font-semibold text-ink hover:text-brand"
        >
          {linkLabel}
          <span className="sr-only"> {highlight}</span>
          <ChevronRight size={16} className="text-brand" />
        </Link>
      )}
    </div>
  );
}
