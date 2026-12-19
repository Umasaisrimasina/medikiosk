import type { ReactNode } from "react";

const VARIANT = {
  light: "bg-white/25 text-white",
  card: "bg-surface-muted text-ink",
  danger: "bg-brand text-white",
} as const;

/** Round icon-only button. aria-label is required (accessibility rule). */
export function IconButton({ variant = "card", label, onClick, kiosk = false, children, className = "" }:
  { variant?: keyof typeof VARIANT; label: string; onClick?: () => void; kiosk?: boolean; children: ReactNode; className?: string }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick}
      className={`inline-flex shrink-0 items-center justify-center rounded-full transition active:scale-95 ${kiosk ? "h-12 w-12" : "h-10 w-10"} ${VARIANT[variant]} ${className}`}>
      {children}
    </button>
  );
}
