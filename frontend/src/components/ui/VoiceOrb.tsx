import { Mic } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

export type OrbState = "idle" | "listening" | "thinking" | "speaking";

/** Voice orb. mini = small gradient sphere for the AskBar; otherwise a 120px mic orb with rings. */
export function VoiceOrb({ state = "idle", size = 120, mini = false, level = 0 }:
  { state?: OrbState; size?: number; mini?: boolean; level?: number }) {
  const reduce = useReducedMotion();
  if (mini) {
    return (
      <span aria-hidden className="block h-8 w-8 rounded-full"
        style={{ background: "radial-gradient(circle at 35% 30%, #fff8 0%, transparent 35%), linear-gradient(135deg, #f5504a, #f89b51)" }} />
    );
  }
  const animate = !reduce && (state === "listening" || state === "speaking" || state === "idle");
  const inner = size * 0.73;
  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }} data-state={state}>
      {animate && [0, 0.8, 1.6].map((delay) => (
        <motion.span key={delay} aria-hidden className="absolute rounded-full border border-white/40"
          style={{ width: size, height: size }}
          initial={{ scale: 1, opacity: 0.35 }} animate={{ scale: 1.7, opacity: 0 }}
          transition={{ duration: 2.4, repeat: Infinity, delay, ease: "easeOut" }} />
      ))}
      <motion.div className="flex items-center justify-center rounded-full"
        style={{ width: size, height: size, background: "rgba(255,255,255,0.28)" }}
        animate={reduce ? undefined : state === "thinking" ? { rotate: 360 } : { scale: 1 + Math.min(level, 1) * 0.08 + 0.02 }}
        transition={state === "thinking" ? { duration: 3, repeat: Infinity, ease: "linear" } : { duration: 1.6, repeat: Infinity, repeatType: "reverse" }}>
        <span className="flex items-center justify-center rounded-full" style={{ width: inner, height: inner, background: "rgba(255,255,255,0.35)" }}>
          <Mic color="#fff" size={Math.round(size * 0.37)} strokeWidth={1.75} aria-hidden />
        </span>
      </motion.div>
    </div>
  );
}
