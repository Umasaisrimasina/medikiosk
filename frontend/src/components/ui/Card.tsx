import type { ReactNode } from "react";
import { motion } from "motion/react";

type Tone = "default" | "muted" | "warm";
const TONE: Record<Tone, string> = { default: "bg-surface", muted: "bg-surface-muted", warm: "bg-card-warm" };

/** White rounded card with optional caption label and top-right action slot. */
export function Card({ label, action, tone = "default", onClick, className = "", children }:
  { label?: string; action?: ReactNode; tone?: Tone; onClick?: () => void; className?: string; children?: ReactNode }) {
  const body = (
    <>
      {(label || action) && (
        <div className="mb-3 flex items-center justify-between">
          <span className="text-sm font-medium text-text-secondary">{label}</span>
          {action}
        </div>
      )}
      {children}
    </>
  );
  const cls = `block w-full rounded-card p-5 text-left shadow-card kiosk:p-6 ${TONE[tone]} ${className}`;
  if (onClick) {
    return (
      <motion.button type="button" onClick={onClick} whileTap={{ scale: 0.97 }} transition={{ duration: 0.12 }} className={cls}>
        {body}
      </motion.button>
    );
  }
  return <div className={cls}>{body}</div>;
}
