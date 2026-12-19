import type { ReactNode } from "react";
import { motion } from "motion/react";

export interface ActionItem { key: string; icon: ReactNode; title: string; description: string; tint?: "indigo" | "pink" | "grey"; onClick?: () => void }
const TINT = { indigo: "bg-accent-indigo/15 text-accent-indigo", pink: "bg-accent-magenta/15 text-accent-magenta", grey: "bg-surface-muted text-ink" } as const;
const OPACITY = [1, 0.85, 0.7];

/** Stacked action cards on the gradient; lower items are more transparent. */
export function ActionSheet({ items }: { items: ActionItem[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {items.map((it, i) => (
        <motion.li key={it.key} initial={{ opacity: 0, y: 16 }} animate={{ opacity: OPACITY[Math.min(i, 2)], y: 0 }} transition={{ duration: 0.28, delay: i * 0.06 }}>
          <button type="button" onClick={it.onClick} className="flex w-full items-center gap-4 rounded-card bg-surface p-4 text-left shadow-card">
            <span className={`flex h-12 w-12 items-center justify-center rounded-tile ${TINT[it.tint ?? "grey"]}`}>{it.icon}</span>
            <span>
              <span className="block text-lg font-bold text-ink">{it.title}</span>
              <span className="block text-sm text-text-secondary">{it.description}</span>
            </span>
          </button>
        </motion.li>
      ))}
    </ul>
  );
}
