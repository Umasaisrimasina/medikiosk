import type { ReactNode } from "react";

type Variant = "hero" | "screen" | "voice";
const BG: Record<Variant, string> = { hero: "bg-hero", screen: "bg-screen", voice: "bg-voice" };

/** Full-height gradient wrapper with optional concentric rings and grain. */
export function GradientScreen({ variant = "hero", rings = false, grain = false, className = "", children }:
  { variant?: Variant; rings?: boolean; grain?: boolean; className?: string; children?: ReactNode }) {
  return (
    <div
      className={`relative min-h-[100dvh] overflow-hidden ${BG[variant]} ${className}`}
      style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      {rings && (
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-[35%] -translate-x-1/2 -translate-y-1/2">
          {[280, 440, 600].map((d) => (
            <span key={d} className="absolute left-1/2 top-1/2 block -translate-x-1/2 -translate-y-1/2 rounded-full border"
              style={{ width: d, height: d, borderColor: "rgba(255,255,255,0.18)" }} />
          ))}
        </div>
      )}
      {grain && (
        <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.03]">
          <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" /></filter>
          <rect width="100%" height="100%" filter="url(#grain)" />
        </svg>
      )}
      <div className="relative">{children}</div>
    </div>
  );
}
