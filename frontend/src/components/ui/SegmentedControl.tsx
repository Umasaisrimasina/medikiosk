import { useId } from "react";
import { motion } from "motion/react";

/** Pill track with a sliding white active pill (layoutId spring). */
export function SegmentedControl<T extends string>({ options, value, onChange, onGradient = true }:
  { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; onGradient?: boolean }) {
  const id = useId();
  return (
    <div role="tablist" className={`inline-flex rounded-full p-1 ${onGradient ? "bg-white/35" : "bg-surface-muted"}`}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button key={o.value} role="tab" aria-selected={active} type="button" onClick={() => onChange(o.value)}
            className="relative rounded-full px-5 py-2 text-[15px]">
            {active && (
              <motion.span layoutId={id} className="absolute inset-0 rounded-full bg-white shadow-card"
                transition={{ type: "spring", stiffness: 500, damping: 40 }} />
            )}
            <span className={`relative ${active ? "font-semibold text-ink" : "font-medium text-ink/70"}`}>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
