import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, type AlertEvent } from "../api/client";
import { chime, unlockAudio } from "./chime";

const REPEAT_MS = 10000;
const FLASH_MS = 800;
const STAFF_NAME = "Nurse Priya";

interface Ctx {
  /** All known alerts, newest first. */
  alerts: AlertEvent[];
  /** Alerts still waiting for staff to acknowledge. */
  pending: AlertEvent[];
  acknowledge: (id: string) => Promise<void>;
  resolve: (id: string) => Promise<void>;
  /** True when the browser has blocked sound until the user clicks once. */
  soundBlocked: boolean;
  enableSound: () => void;
}
const AlertsCtx = createContext<Ctx | null>(null);

/**
 * Subscribes to /api/alerts/stream while a doctor page is open. Chimes every 10s and flashes the tab title
 * while any alert is awaiting acknowledgement (Design.md D1).
 */
export function AlertsProvider({ children }: { children: ReactNode }) {
  const [map, setMap] = useState<Record<string, AlertEvent>>({});
  const [soundBlocked, setSoundBlocked] = useState(false);
  const baseTitle = useRef(document.title);

  useEffect(() => api.subscribeAlerts((e) => {
    setMap((m) => ({ ...m, [e.alert_id]: { ...m[e.alert_id], ...e, type: "alert" } }));
  }), []);

  const alerts = useMemo(
    () => Object.values(map).sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? "")),
    [map],
  );
  const pending = useMemo(() => alerts.filter((a) => a.status === "awaiting_ack"), [alerts]);
  const hasPending = pending.length > 0;

  // Chime now and every 10s until acknowledged.
  useEffect(() => {
    if (!hasPending) return;
    const ring = () => { void chime().then((ok) => setSoundBlocked(!ok)); };
    ring();
    const id = setInterval(ring, REPEAT_MS);
    return () => clearInterval(id);
  }, [hasPending]);

  // Flash the tab title until acknowledged.
  useEffect(() => {
    if (!hasPending) { document.title = baseTitle.current; return; }
    let on = false;
    const id = setInterval(() => { on = !on; document.title = on ? "🚨 EMERGENCY" : baseTitle.current; }, FLASH_MS);
    return () => { clearInterval(id); document.title = baseTitle.current; };
  }, [hasPending]);

  const apply = useCallback((u: { alert_id: string; status: AlertEvent["status"]; staff_name?: string | null; updated_at: string }) => {
    setMap((m) => ({ ...m, [u.alert_id]: { ...m[u.alert_id], status: u.status, staff_name: u.staff_name ?? m[u.alert_id]?.staff_name, updated_at: u.updated_at } }));
  }, []);
  const acknowledge = useCallback(async (id: string) => { apply(await api.ackAlert(id, STAFF_NAME)); }, [apply]);
  const resolve = useCallback(async (id: string) => { apply(await api.resolveAlert(id)); }, [apply]);
  const enableSound = useCallback(() => { unlockAudio(); void chime().then((ok) => setSoundBlocked(!ok)); }, []);

  return <AlertsCtx.Provider value={{ alerts, pending, acknowledge, resolve, soundBlocked, enableSound }}>{children}</AlertsCtx.Provider>;
}

export function useAlerts(): Ctx {
  const ctx = useContext(AlertsCtx);
  if (!ctx) throw new Error("useAlerts must be used inside AlertsProvider");
  return ctx;
}
