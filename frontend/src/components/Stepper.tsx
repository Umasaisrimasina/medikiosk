import { Check } from "lucide-react";

/** Vertical stepper for the left gradient panel: done = white check, current = white pill, upcoming = 60% white. */
export function Stepper({ steps, current }: { steps: { key: string; label: string; sub?: string }[]; current: number }) {
  return (
    <ol className="flex flex-col gap-2">
      {steps.map((s, i) => {
        const done = i < current, on = i === current;
        return (
          <li key={s.key} aria-current={on ? "step" : undefined}
            className={`flex items-center gap-3 rounded-full px-3 py-1.5 ${on ? "bg-white text-ink" : done ? "text-white" : "text-white/60"}`}>
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${on ? "bg-brand text-white" : done ? "bg-white/30" : "border border-white/50"}`}>
              {done ? <Check size={16} strokeWidth={3} aria-hidden /> : i + 1}
            </span>
            <span className="leading-tight">
              <span className="block text-[15px] font-semibold">{s.label}</span>
              {s.sub && <span className={`block text-xs ${on ? "text-text-secondary" : ""}`}>{s.sub}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
