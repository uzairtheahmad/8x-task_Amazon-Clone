import type { ReactNode } from "react";
import { AlertIcon, CheckIcon } from "@/components/icons";

export function Notice({
  tone = "info",
  title,
  children,
  live = false,
}: {
  tone?: "info" | "success" | "error";
  title?: string;
  children?: ReactNode;
  live?: boolean;
}) {
  const styles = {
    info: "border-brand/30 bg-brand-soft text-ink",
    success: "border-save/30 bg-success-soft text-ink",
    error: "border-danger/30 bg-danger-soft text-ink",
  }[tone];
  const Icon = tone === "success" ? CheckIcon : AlertIcon;
  const iconColor = { info: "text-brand", success: "text-save", error: "text-danger" }[tone];
  return (
    <div
      className={`flex gap-3 rounded-xl border p-4 text-sm ${live ? "animate-fade-up" : ""} ${styles}`}
      role={live ? (tone === "error" ? "alert" : "status") : undefined}
      tabIndex={live && tone === "error" ? -1 : undefined}
    >
      <Icon className={`mt-0.5 shrink-0 ${iconColor}`} />
      <div className="min-w-0 space-y-1">
        {title && <p className="font-bold">{title}</p>}
        {children && <div className="text-muted [&_a]:font-semibold [&_a]:text-brand [&_a]:underline-offset-2 [&_a:hover]:text-brand-dark [&_a:hover]:underline">{children}</div>}
      </div>
    </div>
  );
}
