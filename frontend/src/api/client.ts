/** Typed API client matching docs/API.md exactly. Same origin, so paths are relative. */
import type { Lang } from "../i18n/strings";
import { mockAckAlert, mockFhir, mockGenerateSummary, mockQueue, mockSaveSummary, mockTimeline, mockValidateFhir, mockResolveAlert, mockSubscribeAlerts } from "./mockDoctor";
import { mockDocuments, mockUpdateDocument } from "./mockDocs";
import { mockAck, mockCreateSession, mockIntakeNext, mockOcr, mockSessionAlert, mockTriage } from "./mock";

export type TriageLevel = "emergency" | "urgent" | "none";
export type InputType =
  | "choice" | "multi_choice" | "body_map" | "pain_scale" | "free_text" | "yes_no" | "number";
export type DocType =
  | "prescription" | "lab_report" | "diagnosis" | "discharge_summary" | "medicine_record" | "other";
export type ReviewStatus = "pending_physician" | "approved";
export type AlertStatus = "awaiting_ack" | "acknowledged" | "resolved";
export type Bbox = [number, number, number, number] | null;

export interface SessionOut { session_id: string; token: string; created_at: string }
export interface ConsentOut { ok: boolean; consent_id: string; timestamp: string }

export interface TriageReason { code: string; label_en: string; label_local: string; matched: string }
export interface TriageResult {
  red_flag: boolean;
  level: TriageLevel;
  reasons: TriageReason[];
  source: "rules" | "llm" | "rules+llm";
  spoken_instruction_url: string | null;
}

export interface IntakeNextRequest {
  session_id: string;
  lang: Lang;
  question_id?: string;
  answer_text?: string;
  answer_value?: string | number | string[] | null;
  input_mode: "voice" | "tap" | "text";
}
export interface IntakeOption { value: string; label: string; icon?: string | null }
export interface IntakeNextResponse {
  question_id: string | null;
  field: string | null;
  question_text: string | null;
  question_audio_url: string | null;
  is_followup: boolean;
  input_type: InputType | null;
  options: IntakeOption[];
  filled_fields: string[];
  progress: number;
  done: boolean;
  red_flag: TriageResult | null;
  /** Warm acknowledgement of the previous answer, shown/spoken before this question. */
  ack?: string | null;
}

export interface OcrMedication {
  name: string | null; dose: string | null; frequency: string | null; duration: string | null;
  route: string | null; confidence: number; uncertain: boolean; alternatives: string[]; bbox: Bbox;
}
export interface OcrLab {
  test: string; value: string | null; unit: string | null; ref_range: string | null;
  ref_range_source: "report" | "fallback" | "none";
  abnormal: "high" | "low" | "normal" | "unknown";
  confidence: number; uncertain: boolean; bbox: Bbox;
}
export interface OcrDiagnosis { text: string; confidence: number; uncertain: boolean; bbox: Bbox }
export interface OcrResult {
  doc_id: string; doc_type: DocType; doc_date: string | null; prescriber: string | null;
  image_url: string; medications: OcrMedication[]; labs: OcrLab[]; diagnoses: OcrDiagnosis[];
  warnings: string[];
}

export interface Correction { path: string; old: string | number | boolean | null; new: string | number | boolean | null }
export interface AppliedCorrection extends Correction { verified: boolean; by: string; timestamp: string }

export interface TimelineEvent {
  date: string;
  type: "medication" | "lab" | "diagnosis" | "visit" | "intake";
  title: string; detail: string; abnormal: boolean; uncertain: boolean; source_doc_id: string | null;
}

export interface Summary {
  patient: { name: string | null; age: number | null; sex: string | null; language: Lang; token: string };
  chief_complaint: string;
  duration: string;
  hpi_socrates: {
    site: string; onset: string; character: string; radiation: string; associations: string;
    time_course: string; exacerbating_relieving: string; severity: string;
  };
  red_flags: string[];
  current_medications: {
    name: string | null; dose: string | null; frequency: string | null; route: string | null; verified: boolean;
  }[];
  allergies: string[];
  past_history: string[];
  abnormal_reports: string[];
  ayush: {
    vaya: string;
    pramana: { height_cm: number | null; weight_kg: number | null; bmi: number | null };
    ahara_shakti: string; vyayama_shakti: string; satmya: string; prakriti_indicative: string;
    for_physician: string[];
  };
  clinical_observations: string;
  narrative_en: string;
  patient_quotes: { lang: Lang; text: string }[];
  review_status: ReviewStatus;
  generated_at: string;
  disclaimer: string;
}

export interface AlertEvent {
  type: "alert" | "alert_update";
  alert_id: string;
  session_id?: string;
  level?: TriageLevel;
  name?: string;
  token?: string;
  kiosk_id?: string;
  reasons?: TriageReason[];
  status: AlertStatus;
  staff_name?: string;
  created_at?: string;
  updated_at?: string;
}
export interface AlertUpdate { alert_id: string; status: AlertStatus; staff_name?: string | null; updated_at: string }
export interface SessionAlert { alert_id: string | null; level?: TriageLevel; status: "none" | AlertStatus; staff_name?: string | null }

export interface QueueItem {
  session_id: string; name: string | null; age: number | null; token: string; language: Lang;
  chief_complaint: string; red_flag_level: TriageLevel; review_status: ReviewStatus; created_at: string;
}
export interface SttOut { text: string; language_detected: string | null; provider: "elevenlabs" | "none" }
export interface Health { ok: boolean; llm: boolean; voice: boolean }

/** Error carrying the HTTP status and the API's `{detail}` message. */
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const TIMEOUT_MS = 20000;
// Vision/LLM endpoints (OCR) routinely take 25-45s, well past the default; give them room.
const OCR_TIMEOUT_MS = 60000;

async function request<T>(path: string, init: RequestInit = {}, timeoutMs = TIMEOUT_MS): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(path, { ...init, signal: ctrl.signal });
    if (!res.ok) {
      const body = await res.json().catch(() => ({ detail: res.statusText }));
      throw new ApiError(res.status, body.detail ?? res.statusText);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: body === undefined ? undefined : JSON.stringify(body),
});

const realApi = {
  health: () => request<Health>("/api/health"),
  createSession: (kiosk_id?: string) => request<SessionOut>("/api/session", json("POST", { kiosk_id })),
  deleteSession: (id: string) => request<{ ok: boolean; deleted: Record<string, number> }>(`/api/session/${id}`, { method: "DELETE" }),
  consent: (session_id: string, accepted: boolean, lang: Lang) =>
    request<ConsentOut>("/api/consent", json("POST", { session_id, accepted, lang })),
  intakeNext: (body: IntakeNextRequest) => request<IntakeNextResponse>("/api/intake/next", json("POST", body)),
  triage: (text: string, lang: Lang) => request<TriageResult>("/api/triage", json("POST", { text, lang })),
  ocr: (session_id: string, file: File) => {
    const form = new FormData();
    form.append("session_id", session_id);
    form.append("file", file);
    return request<OcrResult>("/api/ocr", { method: "POST", body: form }, OCR_TIMEOUT_MS);
  },
  updateDocument: (doc_id: string, corrections: Correction[]) =>
    request<{ ok: boolean; doc_id: string; applied: AppliedCorrection[] }>(`/api/documents/${doc_id}`, json("PUT", { corrections })),
  /** Scanned documents of a session. NOT in docs/API.md yet: assumed GET /api/documents?session_id=; callers must handle failure. */
  documents: (session_id: string) => request<{ documents: OcrResult[] }>(`/api/documents?session_id=${encodeURIComponent(session_id)}`),
  timeline: (session_id: string) => request<{ events: TimelineEvent[] }>(`/api/timeline/${session_id}`),
  generateSummary: (session_id: string) => request<Summary>(`/api/summary/${session_id}`, json("POST", {})),
  saveSummary: (session_id: string, summary: Summary) => request<Summary>(`/api/summary/${session_id}`, json("PUT", summary)),
  fhir: (session_id: string) => request<Record<string, unknown>>(`/api/fhir/${session_id}`),
  validateFhir: (session_id: string) => request<{ valid: boolean; errors: string[] }>(`/api/fhir/${session_id}/validate`),
  queue: () => request<QueueItem[]>("/api/queue"),
  ackAlert: (alert_id: string, staff_name?: string) => request<AlertUpdate>(`/api/alerts/${alert_id}/ack`, json("POST", { staff_name })),
  resolveAlert: (alert_id: string) => request<AlertUpdate>(`/api/alerts/${alert_id}/resolve`, json("POST", {})),
  sessionAlert: (session_id: string) => request<SessionAlert>(`/api/session/${session_id}/alert`),
  stt: (file: Blob, lang: Lang) => {
    const form = new FormData();
    form.append("file", file, "speech.webm");
    form.append("lang", lang);
    return request<SttOut>("/api/stt", { method: "POST", body: form });
  },
  /** Returns MP3 bytes, or null on 503 so the caller falls back to browser speechSynthesis. */
  tts: async (text: string, lang: Lang): Promise<Blob | null> => {
    const res = await fetch("/api/tts", json("POST", { text, lang }));
    return res.ok ? res.blob() : null;
  },
  loadDemo: (patient: "routine" | "emergency") =>
    request<{ session_id: string }>(`/api/demo/load?patient=${patient}`, { method: "POST" }),
  /** Subscribe to staff alerts (SSE). Returns a function that closes the stream. */
  subscribeAlerts: (onEvent: (e: AlertEvent) => void): (() => void) => {
    const es = new EventSource("/api/alerts/stream");
    es.onmessage = (m) => onEvent(JSON.parse(m.data) as AlertEvent);
    return () => es.close();
  },
};

/** True when VITE_USE_MOCKS=true: contract-shaped mocks replace the endpoints the kiosk flow needs. */
export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === "true";

const mockApi: typeof realApi = {
  ...realApi,
  createSession: async () => mockCreateSession(),
  deleteSession: async () => ({ ok: true, deleted: {} }),
  consent: async () => ({ ok: true, consent_id: "mock-consent", timestamp: new Date().toISOString() }),
  intakeNext: async (body) => mockIntakeNext(body),
  triage: async (text, lang) => mockTriage(text, lang),
  sessionAlert: async (id) => mockSessionAlert(id),
  ocr: async (id, file) => mockOcr(file, id),
  documents: async (id) => ({ documents: mockDocuments(id) }),
  updateDocument: async (docId, corrections) => mockUpdateDocument(docId, corrections),
  ackAlert: async (id, staff) => (staff ? mockAckAlert(id, staff) : mockAck(id)),
  resolveAlert: async (id) => mockResolveAlert(id),
  queue: async () => mockQueue(),
  timeline: async (id) => mockTimeline(id),
  generateSummary: async (id) => mockGenerateSummary(id),
  saveSummary: async (id, summary) => mockSaveSummary(id, summary),
  fhir: async (id) => mockFhir(id),
  validateFhir: async () => mockValidateFhir(),
  subscribeAlerts: (cb) => mockSubscribeAlerts(cb),
  stt: async () => ({ text: "", language_detected: null, provider: "none" }),
  tts: async () => null,
  loadDemo: async (patient) => ({ session_id: patient === "routine" ? "demo-routine" : "demo-emergency" }),
};

/** The API used by the app: the real client, or mocks when VITE_USE_MOCKS=true. */
export const api: typeof realApi = USE_MOCKS ? mockApi : realApi;
