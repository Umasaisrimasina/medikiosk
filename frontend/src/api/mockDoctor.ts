/** Contract-shaped mocks for the doctor dashboard (queue, alert stream, ack/resolve). Used when VITE_USE_MOCKS=true.
 *  The alert "stream" is an in-page listener list plus a BroadcastChannel so a kiosk tab can alert a doctor tab. */
import type { AlertEvent, AlertUpdate, QueueItem, Summary, TimelineEvent, TriageReason } from "./client";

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

const DISCLAIMER = "Assists intake — not a medical diagnosis. For physician review.";
const saved = new Map<string, Summary>();

const AYUSH_EMPTY: Summary["ayush"] = {
  vaya: "", pramana: { height_cm: null, weight_kg: null, bmi: null }, ahara_shakti: "", vyayama_shakti: "", satmya: "",
  prakriti_indicative: "", for_physician: ["sara", "samhanana", "sattva", "vikriti"],
};

/** Build a contract-shaped Summary for a demo or kiosk session. */
function baseSummary(sessionId: string): Summary {
  const common = { review_status: "pending_physician" as const, generated_at: new Date().toISOString(), disclaimer: DISCLAIMER, ayush: AYUSH_EMPTY, clinical_observations: "", allergies: [] as string[] };
  if (sessionId === DEMO_EMERGENCY_ID) {
    return {
      ...common,
      patient: { name: "Lakshmi Devi", age: 61, sex: "F", language: "hi", token: "OPD-042" },
      chief_complaint: "Severe chest pain with difficulty breathing", duration: "Started today",
      hpi_socrates: { site: "Chest", onset: "Sudden, today", character: "Pressure", radiation: "Not reported", associations: "Breathlessness, sweating",
        time_course: "Constant", exacerbating_relieving: "Not reported", severity: "9/10" },
      red_flags: ["Chest pain", "Breathing difficulty"], current_medications: [], past_history: ["Hypertension"], abnormal_reports: [],
      narrative_en: "61-year-old woman reports sudden severe chest pressure with difficulty breathing. Emergency alert raised at the kiosk; immediate assessment requested.",
      patient_quotes: [{ lang: "hi", text: "सीने में बहुत दर्द है, सांस नहीं आ रही" }],
    };
  }
  if (sessionId === DEMO_ROUTINE_ID) {
    return {
      ...common,
      patient: { name: "Ravi Kumar", age: 52, sex: "M", language: "te", token: "OPD-041" },
      chief_complaint: "Lower-right abdominal pain", duration: "3 days",
      hpi_socrates: { site: "Lower-right abdomen", onset: "Gradual, 3 days ago", character: "Cramping", radiation: "None", associations: "Nausea, fever",
        time_course: "Comes and goes, worsening", exacerbating_relieving: "Worse after meals", severity: "7/10" },
      red_flags: [], allergies: ["No known drug allergies"], past_history: ["Type 2 diabetes", "Hypertension"],
      current_medications: [
        { name: "Metformin", dose: null, frequency: "BD", route: "oral", verified: false },
        { name: "Amlodipine", dose: "5 mg", frequency: "OD", route: "oral", verified: true },
      ],
      abnormal_reports: ["HbA1c 8.2 % (high)", "Hemoglobin 10.2 g/dL (low)"],
      narrative_en: "52-year-old man with 3 days of cramping lower-right abdominal pain (7/10) with nausea and fever. Known diabetes and hypertension. Recent HbA1c is high and hemoglobin is low. One Metformin dose could not be read from the prescription and needs verification.",
      patient_quotes: [{ lang: "te", text: "Naaku moodu rojula nunchi kadupu noppi undi" }],
    };
  }
  return {
    ...common,
    patient: { name: sessionId === "demo-urgent" ? "Sita Devi" : "Kiosk patient", age: sessionId === "demo-urgent" ? 34 : null, sex: null, language: "en", token: "OPD-043" },
    chief_complaint: sessionId === "demo-urgent" ? "Severe headache" : "Not yet provided", duration: "",
    hpi_socrates: { site: "", onset: "", character: "", radiation: "", associations: "", time_course: "", exacerbating_relieving: "", severity: sessionId === "demo-urgent" ? "9/10" : "" },
    red_flags: [], current_medications: [], past_history: [], abnormal_reports: [], narrative_en: "", patient_quotes: [],
  };
}

/** Mock of POST /api/summary/{id}: returns the doctor's saved copy if one exists. */
export function mockGenerateSummary(sessionId: string): Summary {
  const s = saved.get(sessionId) ?? baseSummary(sessionId);
  return { ...s, review_status: approved.has(sessionId) ? "approved" : s.review_status };
}

/** Mock of PUT /api/summary/{id}. */
export function mockSaveSummary(sessionId: string, summary: Summary): Summary {
  saved.set(sessionId, summary);
  if (summary.review_status === "approved") approved.add(sessionId); else approved.delete(sessionId);
  return summary;
}

/** Mock of GET /api/timeline/{id}. */
export function mockTimeline(sessionId: string): { events: TimelineEvent[] } {
  if (sessionId !== DEMO_ROUTINE_ID) return { events: [] };
  return { events: [
    { date: "2026-12-19", type: "intake", title: "Intake: lower-right abdominal pain", detail: "7/10, 3 days, nausea and fever", abnormal: false, uncertain: false, source_doc_id: null },
    { date: "2026-11-02", type: "lab", title: "HbA1c 8.2 %", detail: "Reference 4.0-5.6 %", abnormal: true, uncertain: false, source_doc_id: "doc-lab" },
    { date: "2026-11-02", type: "lab", title: "Hemoglobin 10.2 g/dL", detail: "Reference 13.0-17.0 g/dL", abnormal: true, uncertain: false, source_doc_id: "doc-lab" },
    { date: "2026-10-15", type: "medication", title: "Metformin", detail: "Dose unclear, BD, 30 days", abnormal: false, uncertain: true, source_doc_id: "doc-rx" },
    { date: "2026-10-15", type: "medication", title: "Amlodipine 5 mg", detail: "OD, 30 days", abnormal: false, uncertain: false, source_doc_id: "doc-rx" },
    { date: "2026-10-15", type: "diagnosis", title: "Type 2 diabetes mellitus", detail: "From prescription", abnormal: false, uncertain: false, source_doc_id: "doc-rx" },
  ] };
}

/** Mock of GET /api/fhir/{id}: a small valid-shaped collection Bundle. */
export function mockFhir(sessionId: string): Record<string, unknown> {
  const s = mockGenerateSummary(sessionId);
  return {
    resourceType: "Bundle", type: "collection",
    entry: [
      { resource: { resourceType: "Patient", id: sessionId, name: [{ text: s.patient.name ?? "Unknown" }], identifier: [{ system: "https://abdm.gov.in/mock", value: "ABDM-ready mock" }] } },
      { resource: { resourceType: "Condition", subject: { reference: `Patient/${sessionId}` }, verificationStatus: { coding: [{ code: "provisional" }] }, code: { text: s.chief_complaint } } },
    ],
  };
}

/** Mock of GET /api/fhir/{id}/validate. */
export function mockValidateFhir(): { valid: boolean; errors: string[] } { return { valid: true, errors: [] }; }
