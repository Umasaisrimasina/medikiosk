import { useEffect } from "react";
import { Check } from "lucide-react";
import { motion } from "motion/react";
import type { IntakeOption } from "../api/client";
import { OptionIcon } from "./optionIcons";

/** Grid of big icon tiles (single or multi select). Number keys 1-9 select tiles on laptops. */
export function IconGrid({ options, selected, multi = false, onChange }: {
  options: IntakeOption[]; selected: string[]; multi?: boolean; onChange: (values: string[]) => void;
}) {
  const toggle = (value: string) => {
    if (!multi) return onChange([value]);
    if (value === "none") return onChange(selected.includes("none") ? [] : ["none"]);
    const rest = selected.filter((v) => v !== "none");
    onChange(rest.includes(value) ? rest.filter((v) => v !== value) : [...rest, value]);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || e.ctrlKey || e.metaKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= 9 && options[n - 1]) toggle(options[n - 1].value);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const dense = options.length > 6;
  return (
    <div role={multi ? "group" : "radiogroup"} className={`grid gap-3 ${dense ? "grid-cols-4" : "grid-cols-3"}`}>
      {options.map((o, i) => {
        const on = selected.includes(o.value);
        return (
          <motion.button key={o.value} type="button" role={multi ? "checkbox" : "radio"} aria-checked={on}
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, delay: i * 0.04 }}
            whileTap={{ scale: 0.97 }} onClick={() => toggle(o.value)}
            className={`relative flex flex-col items-center justify-center gap-2 rounded-tile border-2 p-3 text-center
              ${dense ? "min-h-[96px]" : "min-h-[130px]"} ${on ? "border-brand bg-blush" : "border-transparent bg-surface shadow-card"}`}>
            {on && (
              <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-brand text-white">
                <Check size={14} strokeWidth={3} aria-hidden />
              </span>
            )}
            <span className="text-ink"><OptionIcon name={o.icon} size={dense ? 32 : 40} /></span>
            <span className={`font-semibold leading-tight text-ink ${dense ? "text-base" : "text-lg"}`}>{o.label}</span>
            {i < 9 && <span aria-hidden className="absolute bottom-1.5 left-2 text-[11px] font-medium text-text-tertiary">{i + 1}</span>}
          </motion.button>
        );
      })}
    </div>
  );
}
