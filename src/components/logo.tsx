import Link from "next/link";

/** Original wordmark (no third-party marks). */
export function Logo({ className = "", tone = "brand" }: { className?: string; tone?: "brand" | "white" }) {
  return (
    <Link
      href="/"
      className={`inline-flex items-center text-[26px] leading-none font-extrabold tracking-tight transition-opacity hover:opacity-80 ${tone === "white" ? "text-white" : "text-brand"} ${className}`}
      aria-label="Shoplane home"
    >
      Shoplane
    </Link>
  );
}
