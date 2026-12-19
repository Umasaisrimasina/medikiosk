import { useReducedMotion } from "motion/react";

/** Vertical bars. Pass `level` (0..1 mic RMS) for audio-reactive heights, else a CSS loop animates them. */
export function Waveform({ level, bars = 28, tone = "light", className = "" }:
  { level?: number; bars?: number; tone?: "light" | "dark"; className?: string }) {
  const reduce = useReducedMotion();
  const reactive = typeof level === "number";
  return (
    <div aria-hidden className={`flex h-16 items-center justify-center gap-1.5 ${className}`}>
      {Array.from({ length: bars }, (_, i) => {
        const shape = 0.35 + 0.65 * Math.abs(Math.sin(i * 1.7));
        const h = reactive ? 6 + shape * level! * 56 : 8 + shape * 40;
        return (
          <span key={i} className={`w-1 rounded-full ${tone === "light" ? "bg-white/70" : "bg-ink"} ${!reactive && !reduce ? "animate-pulse" : ""}`}
            style={{ height: h, animationDelay: `${(i % 7) * 90}ms`, transition: "height 60ms linear" }} />
        );
      })}
    </div>
  );
}
