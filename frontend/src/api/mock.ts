/** Contract-shaped mock API (docs/API.md) used when VITE_USE_MOCKS=true and the backend is not ready.
 *  Question text exists in en and hi only (te/ta fall back to English); the real backend has all four. */
import type {
  IntakeNextRequest, IntakeNextResponse, IntakeOption, InputType, OcrResult, SessionAlert, SessionOut, TriageResult, TriageReason,
} from "./client";
import { registerMockDoc } from "./mockDocs";
import { mockAlertStatus, mockAckAlert, raiseMockAlert } from "./mockDoctor";
import { t, type Lang, type StringKey } from "../i18n/strings";

interface MockQ {
  id: string; field: string; type: InputType; en: string; hi: string; ifYes?: boolean;
  options?: { value: string; icon: string; en: string; hi: string }[];
}

const yn = [{ value: "yes", icon: "check", en: "Yes", hi: "हाँ" }, { value: "no", icon: "x", en: "No", hi: "नहीं" }];
const COMPLAINTS: [string, string, StringKey][] = [
  ["fever", "thermometer", "symFever"], ["headache", "brain", "symHeadache"], ["vomiting", "droplets", "symVomiting"],
  ["breathing_difficulty", "wind", "symBreathing"], ["chest_pain", "heart-pulse", "symChestPain"], ["leg_pain", "footprints", "symLegPain"],
  ["cough", "message-circle-warning", "symCough"], ["injury", "bandage", "symInjury"], ["cold", "snowflake", "symCold"],
  ["stomach_pain", "circle-dot", "symStomachPain"], ["dizziness", "rotate-3d", "symDizziness"], ["other", "ellipsis", "symOther"],
];

const BANK: MockQ[] = [
  { id: "name", field: "name", type: "free_text", en: "What is your name?", hi: "आपका नाम क्या है?" },
  { id: "age", field: "age", type: "number", en: "How old are you?", hi: "आपकी उम्र कितनी है?" },
  { id: "sex", field: "sex", type: "choice", en: "Are you male or female?", hi: "आप पुरुष हैं या महिला?", options: [
    { value: "M", icon: "user", en: "Male", hi: "पुरुष" }, { value: "F", icon: "user-round", en: "Female", hi: "महिला" },
    { value: "O", icon: "users", en: "Other", hi: "अन्य" }] },
  { id: "chief_complaint", field: "complaint", type: "choice", en: "What is troubling you today? Tell me, or touch a picture.", hi: "आज आपको क्या तकलीफ़ है? बोलिए या तस्वीर छुइए." },
  { id: "site", field: "site", type: "body_map", en: "Where is the pain?", hi: "दर्द कहाँ है?", options: [
    { value: "head", icon: "brain", en: "Head", hi: "सिर" }, { value: "neck", icon: "user", en: "Neck", hi: "गर्दन" },
    { value: "chest", icon: "heart", en: "Chest", hi: "छाती" }, { value: "abdomen_upper", icon: "circle", en: "Upper abdomen", hi: "पेट ऊपर" },
    { value: "abdomen_lower_left", icon: "circle", en: "Lower left abdomen", hi: "पेट नीचे बायाँ" },
    { value: "abdomen_lower_right", icon: "circle", en: "Lower right abdomen", hi: "पेट नीचे दायाँ" },
    { value: "back", icon: "arrow-down", en: "Back", hi: "पीठ" }, { value: "arm", icon: "hand", en: "Arm", hi: "हाथ" },
    { value: "leg", icon: "footprints", en: "Leg", hi: "पैर" }] },
  { id: "onset", field: "onset", type: "choice", en: "Since when?", hi: "यह कब से है?", options: [
    { value: "today", icon: "sun", en: "Today", hi: "आज" }, { value: "1_3_days", icon: "calendar", en: "1 to 3 days", hi: "1 से 3 दिन" },
    { value: "4_7_days", icon: "calendar-days", en: "4 to 7 days", hi: "4 से 7 दिन" }, { value: "over_week", icon: "calendar-range", en: "More than a week", hi: "एक हफ़्ते से ज़्यादा" }] },
  { id: "character", field: "character", type: "choice", en: "What does the pain feel like?", hi: "दर्द कैसा है?", options: [
    { value: "sharp", icon: "zap", en: "Sharp", hi: "तेज़ चुभन" }, { value: "dull", icon: "cloud", en: "Dull", hi: "हल्का दबा हुआ" },
    { value: "cramping", icon: "waves", en: "Cramping", hi: "ऐंठन" }, { value: "burning", icon: "flame", en: "Burning", hi: "जलन" },
    { value: "pressure", icon: "gauge", en: "Pressure", hi: "दबाव" }] },
  { id: "radiation", field: "radiation", type: "yes_no", en: "Does the pain spread anywhere else?", hi: "क्या दर्द कहीं और फैलता है?", options: yn },
  { id: "associations", field: "associations", type: "multi_choice", en: "Do you have any of these as well?", hi: "क्या इनमें से कुछ और भी है?", options: [
    { value: "nausea", icon: "frown", en: "Nausea", hi: "जी मिचलाना" }, { value: "vomiting", icon: "droplets", en: "Vomiting", hi: "उल्टी" },
    { value: "fever", icon: "thermometer", en: "Fever", hi: "बुखार" }, { value: "sweating", icon: "droplet", en: "Sweating", hi: "पसीना" },
    { value: "breathless", icon: "wind", en: "Breathless", hi: "सांस फूलना" }, { value: "none", icon: "ban", en: "None", hi: "कोई नहीं" }] },
  { id: "time_course", field: "time_course", type: "choice", en: "How does it come?", hi: "यह कैसे आता है?", options: [
    { value: "constant", icon: "minus", en: "Constant", hi: "लगातार" }, { value: "comes_goes", icon: "activity", en: "Comes and goes", hi: "आता-जाता" },
    { value: "worsening", icon: "trending-up", en: "Getting worse", hi: "बढ़ रहा है" }] },
  { id: "exacerbating_relieving", field: "exacerbating_relieving", type: "free_text", en: "What makes it better or worse?", hi: "क्या करने से बढ़ता या घटता है?" },
  { id: "severity", field: "severity", type: "pain_scale", en: "How strong is the pain? (0 to 10)", hi: "दर्द कितना तेज़ है? (0 से 10)" },
  { id: "allergies", field: "allergies", type: "free_text", en: "Are you allergic to any medicine?", hi: "क्या आपको किसी दवा से एलर्जी है?" },
  { id: "past_history", field: "past_history", type: "multi_choice", en: "Do you have any of these conditions?", hi: "क्या आपको इनमें से कोई बीमारी है?", options: [
    { value: "diabetes", icon: "droplet", en: "Diabetes", hi: "मधुमेह" }, { value: "hypertension", icon: "gauge", en: "High BP", hi: "ब्लड प्रेशर" },
    { value: "heart_disease", icon: "heart-pulse", en: "Heart disease", hi: "हृदय रोग" }, { value: "asthma", icon: "wind", en: "Asthma", hi: "दमा" },
    { value: "thyroid", icon: "activity", en: "Thyroid", hi: "थायरॉइड" }, { value: "none", icon: "ban", en: "None", hi: "कोई नहीं" }] },
  { id: "ayush_mode", field: "ayush_mode", type: "yes_no", en: "Would you like to answer a few optional AYUSH questions?", hi: "क्या आप कुछ वैकल्पिक आयुष प्रश्नों के उत्तर देना चाहेंगे?", options: yn },
  { id: "appetite", field: "ahara_shakti", type: "choice", en: "How is your appetite?", hi: "आपकी भूख कैसी है?", ifYes: true, options: [
    { value: "low", icon: "battery-low", en: "Low", hi: "कम" }, { value: "moderate", icon: "battery-medium", en: "Moderate", hi: "ठीक-ठाक" },
    { value: "high", icon: "battery-full", en: "High", hi: "ज़्यादा" }] },
  { id: "energy", field: "vyayama_shakti", type: "choice", en: "How easily do you get tired?", hi: "आप कितनी जल्दी थक जाते हैं?", ifYes: true, options: [
    { value: "easily", icon: "battery-low", en: "Very easily", hi: "बहुत जल्दी" }, { value: "sometimes", icon: "battery-medium", en: "Sometimes", hi: "कभी-कभी" },
    { value: "rarely", icon: "battery-full", en: "Rarely", hi: "कम ही" }] },
  { id: "food_habits", field: "satmya", type: "free_text", en: "What do you usually eat? Anything that does not suit you?", hi: "आप आमतौर पर क्या खाते हैं? कुछ जो आपको सूट नहीं करता?", ifYes: true },
  { id: "height_cm", field: "height_cm", type: "number", en: "How tall are you? (in cm)", hi: "आपकी लंबाई कितनी है? (सेमी में)", ifYes: true },
  { id: "weight_kg", field: "weight_kg", type: "number", en: "What is your weight? (in kg)", hi: "आपका वज़न कितना है? (किलो में)", ifYes: true },
];

interface Sess { ayush?: boolean; token: string; answered: Set<string>; filled: Set<string>; alertId: string | null; alertAt: number; name?: string }
const sessions = new Map<string, Sess>();
const ACK_AFTER_MS = 6000;

const RED_RULES: [RegExp, TriageReason][] = [
  [/chest pain|seene mein dard|सीने में दर्द|ఛాతీ నొప్పి|நெஞ்சு வலி/i, { code: "chest_pain", label_en: "Chest pain", label_local: "सीने में दर्द", matched: "chest pain" }],
  [/cannot breathe|can't breathe|breathing difficulty|short of breath|saans nahi|सांस नहीं/i, { code: "breathlessness", label_en: "Breathing difficulty", label_local: "सांस की तकलीफ़", matched: "cannot breathe" }],
  [/suicide|want to die|आत्महत्या/i, { code: "self_harm", label_en: "Self-harm", label_local: "खुद को नुकसान", matched: "want to die" }],
];

/** Deterministic rules triage, same shape as POST /api/triage. */
export function mockTriage(text: string, lang: Lang): TriageResult {
  const reasons = RED_RULES.filter(([re]) => re.test(text)).map(([, r]) => r);
  return {
    red_flag: reasons.length > 0, level: reasons.length ? "emergency" : "none", reasons, source: "rules",
    spoken_instruction_url: reasons.length ? `/audio/stay_here_${lang}.mp3` : null,
  };
}

function label(o: NonNullable<MockQ["options"]>[number], lang: Lang): string {
  return lang === "hi" ? o.hi : o.en;
}

function build(q: MockQ, s: Sess, lang: Lang, red: TriageResult | null, filled: string[]): IntakeNextResponse {
  const options: IntakeOption[] = q.id === "chief_complaint"
    ? COMPLAINTS.map(([value, icon, key]) => ({ value, icon, label: t(key, lang) }))
    : (q.options ?? []).map((o) => ({ value: o.value, icon: o.icon, label: label(o, lang) }));
  return {
    question_id: q.id, field: q.field, question_text: lang === "hi" ? q.hi : q.en, question_audio_url: null,
    is_followup: false, input_type: q.type, options, filled_fields: filled,
    progress: Math.min(1, s.answered.size / (BANK.length - (s.ayush ? 0 : 5))), done: false, red_flag: red,
  };
}

/** Very small slot-filler so one sentence can skip several questions. */
function slotFill(text: string, s: Sess): string[] {
  const filled: string[] = [];
  const mark = (field: string) => { if (!s.filled.has(field)) { s.filled.add(field); filled.push(field); } };
  if (/stomach|pet |पेट|abdomen/i.test(text)) { mark("complaint"); mark("site"); }
  else if (/head|सिर|headache/i.test(text)) { mark("complaint"); mark("site"); }
  else if (/chest|seene|सीने/i.test(text)) { mark("complaint"); }
  if (/day|din|दिन|week|today|aaj|आज/i.test(text)) mark("onset");
  return filled;
}

/** Mock of POST /api/session. */
export function mockCreateSession(): SessionOut {
  const id = `mock-${Math.random().toString(36).slice(2, 10)}`;
  const token = `OPD-${String(40 + sessions.size + 2).padStart(3, "0")}`;
  sessions.set(id, { token, answered: new Set(), filled: new Set(), alertId: null, alertAt: 0 });
  return { session_id: id, token, created_at: new Date().toISOString() };
}

/** Mock of POST /api/intake/next: triage first, slot-fill, then pick the next unanswered backbone question. */
export function mockIntakeNext(req: IntakeNextRequest): IntakeNextResponse {
  const sess = sessions.get(req.session_id)
    ?? { token: "OPD-042", answered: new Set<string>(), filled: new Set<string>(), alertId: null, alertAt: 0 };
  sessions.set(req.session_id, sess);
  let red: TriageResult | null = null;
  let filled: string[] = [];
  if (req.question_id) {
    const q = BANK.find((b) => b.id === req.question_id);
    const text = req.answer_text ?? (typeof req.answer_value === "string" ? req.answer_value : "");
    const tr = mockTriage(text, req.lang);
    if (tr.red_flag) {
      red = tr;
      if (!sess.alertId) {
        sess.alertId = `al-${Date.now()}`; sess.alertAt = Date.now();
        raiseMockAlert(sess.alertId, req.session_id, sess.token, tr.reasons, sess.name);
      }
    }
    if (q?.id === "name" && req.answer_text) sess.name = req.answer_text;
    if (q?.id === "ayush_mode") sess.ayush = req.answer_value === "yes";
    if (q) { sess.answered.add(q.id); sess.filled.add(q.field); }
    if (req.answer_text) {
      filled = slotFill(req.answer_text, sess);
      BANK.filter((b) => sess.filled.has(b.field)).forEach((b) => sess.answered.add(b.id));
    }
  }
  const next = BANK.find((b) => !sess.answered.has(b.id) && (!b.ifYes || sess.ayush));
  if (!next) {
    return { question_id: null, field: null, question_text: null, question_audio_url: null, is_followup: false,
      input_type: null, options: [], filled_fields: filled, progress: 1, done: true, red_flag: red };
  }
  return build(next, sess, req.lang, red, filled);
}

/** Mock of GET /api/session/{id}/alert: follows the dashboard's ack/resolve; self-acknowledges after a few seconds if nobody does. */
export function mockSessionAlert(id: string): SessionAlert {
  const s = sessions.get(id);
  if (!s?.alertId) return { alert_id: null, status: "none" };
  const bus = mockAlertStatus(s.alertId);
  if (bus === "resolved") return { alert_id: s.alertId, level: "emergency", status: "resolved" };
  const acked = bus === "acknowledged" || Date.now() - s.alertAt > ACK_AFTER_MS;
  return { alert_id: s.alertId, level: "emergency", status: acked ? "acknowledged" : "awaiting_ack", staff_name: acked ? "Nurse Priya" : null };
}

/** Mock of POST /api/alerts/{id}/ack (kiosk fallback long-press). */
export function mockAck(alertId: string) {
  for (const s of sessions.values()) if (s.alertId === alertId) s.alertAt = 0;
  mockAckAlert(alertId, "Kiosk");
  return { alert_id: alertId, status: "acknowledged" as const, staff_name: "Kiosk", updated_at: new Date().toISOString() };
}

/** Mock of POST /api/ocr: a lab report when the file name mentions "lab"/"report", else a prescription with one uncertain dose. */
export async function mockOcr(file: File, sessionId = ""): Promise<OcrResult> {
  await new Promise((r) => setTimeout(r, 1400));
  const image_url = URL.createObjectURL(file);
  const isLab = /lab|report|blood/i.test(file.name);
  const result = isLab ? labResult(image_url) : rxResult(image_url);
  registerMockDoc(sessionId, result);
  return result;
}

function labResult(image_url: string): OcrResult {
  {
    return {
      doc_id: `doc-${Date.now()}`, doc_type: "lab_report", doc_date: "2026-11-02", prescriber: null, image_url,
      medications: [], diagnoses: [], warnings: [],
      labs: [
        { test: "HbA1c", value: "8.2", unit: "%", ref_range: "4.0-5.6", ref_range_source: "report", abnormal: "high", confidence: 0.96, uncertain: false, bbox: null },
        { test: "Hemoglobin", value: "10.2", unit: "g/dL", ref_range: "13.0-17.0", ref_range_source: "report", abnormal: "low", confidence: 0.94, uncertain: false, bbox: null },
        { test: "Creatinine", value: "0.9", unit: "mg/dL", ref_range: "0.7-1.3", ref_range_source: "report", abnormal: "normal", confidence: 0.9, uncertain: false, bbox: null },
      ],
    };
  }
}

function rxResult(image_url: string): OcrResult {
  return {
    doc_id: `doc-${Date.now()}`, doc_type: "prescription", doc_date: "2026-10-15", prescriber: "Dr. A. Rao", image_url,
    medications: [
      { name: "Metformin", dose: null, frequency: "BD (twice daily)", duration: "30 days", route: "oral", confidence: 0.55, uncertain: true, alternatives: ["500 mg", "850 mg"], bbox: null },
      { name: "Amlodipine", dose: "5 mg", frequency: "OD (once daily)", duration: "30 days", route: "oral", confidence: 0.92, uncertain: false, alternatives: [], bbox: null },
    ],
    labs: [], diagnoses: [{ text: "Type 2 diabetes mellitus", confidence: 0.9, uncertain: false, bbox: null }],
    warnings: ["Dose of Metformin is hard to read"],
  };
}
