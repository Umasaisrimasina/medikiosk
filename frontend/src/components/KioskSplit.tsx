import type { ReactNode } from "react";
import { GradientScreen } from "./ui/GradientScreen";

/** Pattern L1: 42% gradient panel + 58% blush panel on laptops; stacked (gradient band on top) below 1024px. */
export function KioskSplit({ left, children }: { left: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-[100dvh] flex-col kiosk:h-[100dvh] kiosk:flex-row">
      <GradientScreen variant="hero" className="shrink-0 kiosk:w-[42%] !min-h-0">
        <div className="flex h-full flex-col gap-6 p-6 kiosk:min-h-[100dvh] kiosk:p-10">{left}</div>
      </GradientScreen>
      <main className="flex flex-1 flex-col items-center justify-center gap-5 bg-blush p-5 kiosk:overflow-y-auto kiosk:p-8">{children}</main>
    </div>
  );
}
