/** Contract-shaped mocks for the doctor dashboard (queue, alert stream, ack/resolve). Used when VITE_USE_MOCKS=true.
 *  The alert "stream" is an in-page listener list plus a BroadcastChannel so a kiosk tab can alert a doctor tab. */
import type { AlertEvent, AlertUpdate, QueueItem, TriageReason } from "./client";

const LEVEL_RANK = { emergency: 0, urgent: 1, none: 2 } as const;
const minutesAgo = (m: number) => new Date(Date.now() - m * 60000).toISOString();

export const DEMO_EMERGENCY_ID = "demo-emergency";
export const DEMO_ROUTINE_ID = "demo-routine";

const CHEST_REASONS: TriageReason[] = [
  { code: "chest_pain", label_en: "Chest pain", label_local: "सीने में दर्द", matched: "severe chest pain" },
  { code: "breathlessness", label_en: "Breathing difficulty", label_local: "सांस की तकलीफ़", matched: "cannot breathe properly" },
];

const alerts = new Map<string, AlertEvent>();
const listeners = new Set<(e: AlertEvent) => void>();
const extraQueue = new Map<string, QueueItem>();
let channel: BroadcastChannel | null = null;
let demoAlertRaised = false;

/** Deliver an event to local listeners and (optionally) other tabs. */
function emit(e: AlertEvent, broadcast = true) {
  const prev = alerts.get(e.alert_id);
  alerts.set(e.alert_id, { ...prev, ...e });
  listeners.forEach((l) => l(e));
  if (broadcast) channel?.postMessage(e);
}

function ensureChannel() {
  if (channel || typeof BroadcastChannel === "undefined") return;
  channel = new BroadcastChannel("medikiosk-mock-alerts");
  channel.onmessage = (m) => emit(m.data as AlertEvent, false);
}

/** Called by the mock kiosk when triage finds an emergency. */
export function raiseMockAlert(alertId: string, sessionId: string, token: string, reasons: TriageReason[], name = "Kiosk patient") {
  ensureChannel();
  extraQueue.set(sessionId, {
    session_id: sessionId, name, age: null, token, language: "en", chief_complaint: reasons.map((r) => r.label_en).join(", "),
    red_flag_level: "emergency", review_status: "pending_physician", created_at: new Date().toISOString(),
  });
  emit({ type: "alert", alert_id: alertId, session_id: sessionId, level: "emergency", name, token, kiosk_id: "03", reasons, status: "awaiting_ack", created_at: new Date().toISOString() });
}

/** Alert status as the kiosk should see it (used by the mock GET /api/session/{id}/alert). */
export function mockAlertStatus(alertId: string): AlertEvent["status"] | null {
  ensureChannel();
  return alerts.get(alertId)?.status ?? null;
}

/** Mock of GET /api/alerts/stream. A demo emergency (Lakshmi Devi) arrives 3s after the first subscription. */
export function mockSubscribeAlerts(onEvent: (e: AlertEvent) => void): () => void {
  ensureChannel();
  listeners.add(onEvent);
  alerts.forEach((a) => { if (a.status !== "resolved") onEvent(a); });
  let timer: ReturnType<typeof setTimeout> | undefined;
  if (!demoAlertRaised) {
    demoAlertRaised = true;
    timer = setTimeout(() => raiseMockAlert("al-demo-042", DEMO_EMERGENCY_ID, "OPD-042", CHEST_REASONS, "Lakshmi Devi"), 3000);
  }
  return () => { listeners.delete(onEvent); if (timer) clearTimeout(timer); };
}

function setStatus(alertId: string, status: AlertEvent["status"], staff?: string): AlertUpdate {
  const updated_at = new Date().toISOString();
  emit({ type: "alert_update", alert_id: alertId, status, staff_name: staff, updated_at });
  return { alert_id: alertId, status, staff_name: staff ?? null, updated_at };
}

/** Mock of POST /api/alerts/{id}/ack. */
export function mockAckAlert(alertId: string, staff = "Staff"): AlertUpdate { return setStatus(alertId, "acknowledged", staff); }
/** Mock of POST /api/alerts/{id}/resolve. */
export function mockResolveAlert(alertId: string): AlertUpdate { return setStatus(alertId, "resolved"); }

/** Mock of GET /api/queue, sorted emergency, urgent, then oldest first. */
export function mockQueue(): QueueItem[] {
  const alerted = [...alerts.values()].some((a) => a.session_id === DEMO_EMERGENCY_ID);
  const rows: QueueItem[] = [
    { session_id: DEMO_ROUTINE_ID, name: "Ravi Kumar", age: 52, token: "OPD-041", language: "te", chief_complaint: "Lower-right abdominal pain for 3 days",
      red_flag_level: "none", review_status: approved.has(DEMO_ROUTINE_ID) ? "approved" : "pending_physician", created_at: minutesAgo(25) },
    { session_id: "demo-urgent", name: "Sita Devi", age: 34, token: "OPD-043", language: "hi", chief_complaint: "Severe headache, pain 9/10",
      red_flag_level: "urgent", review_status: "pending_physician", created_at: minutesAgo(8) },
    ...extraQueue.values(),
  ];
  if (!alerted && !extraQueue.has(DEMO_EMERGENCY_ID)) {
    // Until the demo alert fires the queue still shows Lakshmi as an emergency, as the real backend would after intake.
    rows.push({ session_id: DEMO_EMERGENCY_ID, name: "Lakshmi Devi", age: 61, token: "OPD-042", language: "hi", chief_complaint: "Severe chest pain, cannot breathe",
      red_flag_level: "emergency", review_status: "pending_physician", created_at: minutesAgo(3) });
  }
  return rows.sort((a, b) => LEVEL_RANK[a.red_flag_level] - LEVEL_RANK[b.red_flag_level] || a.created_at.localeCompare(b.created_at));
}

/** Sessions the doctor has approved in the mock (shared with the summary mock). */
export const approved = new Set<string>();
