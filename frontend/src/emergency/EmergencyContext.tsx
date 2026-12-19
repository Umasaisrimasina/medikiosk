import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import type { TriageResult } from "../api/client";

interface Ctx {
  /** The emergency triage result currently shown, or null. */
  triage: TriageResult | null;
  /** Call with any TriageResult; opens the overlay only when level is "emergency". */
  report: (t: TriageResult | null | undefined) => void;
  clear: () => void;
}
const EmergencyCtx = createContext<Ctx | null>(null);

/** Holds the active emergency so any screen can raise it (the overlay itself is rendered by EmergencyHost). */
export function EmergencyProvider({ children }: { children: ReactNode }) {
  const [triage, setTriage] = useState<TriageResult | null>(null);
  const report = useCallback((t: TriageResult | null | undefined) => {
    if (t && t.level === "emergency") setTriage((prev) => prev ?? t);
  }, []);
  const clear = useCallback(() => setTriage(null), []);
  return <EmergencyCtx.Provider value={{ triage, report, clear }}>{children}</EmergencyCtx.Provider>;
}

export function useEmergency(): Ctx {
  const ctx = useContext(EmergencyCtx);
  if (!ctx) throw new Error("useEmergency must be used inside EmergencyProvider");
  return ctx;
}
