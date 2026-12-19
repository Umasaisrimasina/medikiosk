import { Loader2, Mic } from "lucide-react";
import type { ListenState } from "../voice/useListener";

/** Round push-to-talk button: hold (pointer) to talk; the space bar is wired by useListener. */
export function MicButton({ state, label, onStart, onStop, size = 72 }: {
  state: ListenState; label: string; onStart: () => void; onStop: () => void; size?: number;
}) {
  const on = state === "listening";
  return (
    <button type="button" aria-label={label} title={label} aria-pressed={on}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); onStart(); }}
      onPointerUp={onStop} onPointerCancel={onStop} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (on) onStop(); else onStart(); } }}
      style={{ width: size, height: size }}
      className={`flex shrink-0 touch-none select-none items-center justify-center rounded-full text-white shadow-cta transition active:scale-95 ${on ? "bg-dark-red ring-4 ring-brand/40" : "bg-brand"}`}>
      {state === "thinking" ? <Loader2 className="animate-spin" size={size * 0.45} aria-hidden /> : <Mic size={size * 0.45} aria-hidden />}
    </button>
  );
}
