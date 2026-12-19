import type { ReactNode } from "react";

/** Small outlined chip. tone "red" = brand text, "blush" = soft fill, "amber" = unverified. */
export function Chip({ icon, tone = "white", children }:
  { icon?: ReactNode; tone?: "white" | "blush" | "amber" | "success" | "danger"; children: ReactNode }) {
  const TONE = {
    white: "bg-surface border border-line text-brand",
    blush: "bg-blush text-brand",
    amber: "bg-urgent/15 text-ink",
    success: "bg-success/15 text-success",
    danger: "bg-emergency/10 text-emergency",
  } as const;
  return (
    <span className={`inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs font-medium ${TONE[tone]}`}>
      {icon}
      {children}
    </span>
  );
}
