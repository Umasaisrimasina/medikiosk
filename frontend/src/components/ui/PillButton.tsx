import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Loader2 } from "lucide-react";

export type PillVariant = "primary" | "secondary" | "accent" | "chip" | "ghost-light";
type Size = "sm" | "md" | "lg";

const VARIANT: Record<PillVariant, string> = {
  primary: "bg-brand text-white shadow-cta active:bg-dark-red rounded-cta font-semibold",
  secondary: "bg-surface-muted text-ink rounded-cta font-semibold",
  accent: "bg-accent-indigo text-white rounded-full text-[13px] font-semibold",
  chip: "bg-surface-muted text-ink rounded-full text-[13px] font-medium",
  "ghost-light": "bg-white/15 text-white rounded-full font-medium",
};
const SIZE: Record<Size, string> = { sm: "h-8 px-3.5", md: "h-12 px-6 text-base", lg: "h-16 px-8 text-lg" };

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: PillVariant;
  size?: Size;
  icon?: ReactNode;
  loading?: boolean;
  fullWidth?: boolean;
  /** For accent: use the magenta colour instead of indigo. */
  magenta?: boolean;
}

/** Pill/CTA button. accent and chip variants have fixed small heights. */
export function PillButton({ variant = "primary", size = "md", icon, loading, fullWidth, magenta, className = "", children, disabled, ...rest }: Props) {
  const fixed = variant === "accent" || variant === "chip" ? "h-8 px-3.5" : SIZE[size];
  const color = variant === "accent" && magenta ? "!bg-accent-magenta" : "";
  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 transition-transform duration-100 active:scale-[0.97] disabled:opacity-50 ${VARIANT[variant]} ${fixed} ${color} ${fullWidth ? "w-full" : ""} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 className="animate-spin" size={20} aria-hidden /> : icon}
      {children}
    </button>
  );
}
