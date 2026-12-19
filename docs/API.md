# MediKiosk API — Binding Contract

This file is the **single binding contract** between the backend terminal (`backend/`) and the frontend
terminal (`frontend/`). They only meet through this file: if the shape here changes, change it here first.
All patient-facing text exists in four languages — `en`, `hi`, `te`, `ta`. The SPA and API are served
**same-origin** (no CORS). Every error response has the shape `{"detail": "<message>"}`.

## Conventions
- **Timestamps**: ISO-8601 UTC strings, e.g. `"2026-12-19T09:41:12Z"`.
- **`lang`**: one of `"en" | "hi" | "te" | "ta"` everywhere it appears.
- **Auth**: none in the demo build (single-tenant kiosk + staff dashboard, same origin).
- **IDs**: `session_id`, `doc_id`, `alert_id`, `consent_id` are opaque strings (UUIDs). `token` is the
  human-facing queue number like `"OPD-042"`.
- **Content types**: JSON unless noted. `/api/ocr` and `/api/stt` are `multipart/form-data`;
  `/api/tts` returns `audio/mpeg`; `/api/documents/{id}/image` returns an image; `/api/alerts/stream` is
  `text/event-stream`.
- **Triage runs first**: every answer submitted to `/api/intake/next` is passed through triage before the
  next question is chosen, so a `red_flag` can appear on any step.
- **Graceful degradation**: when the LLM or voice provider is unavailable the API still returns a valid
  (deterministic / fallback) response — it never 500s because an upstream AI call failed. Audio URL fields
  are `null` when no pre-rendered/synthesized audio is available (frontend falls back to browser TTS).

---

### POST /api/session
Create a new kiosk session and assign a queue token.

Request:
```json
{ "kiosk_id": "03" }
```
`kiosk_id` is optional.

Response `201`:
```json
{ "session_id": "a3f1c0de-...", "token": "OPD-042", "created_at": "2026-12-19T09:41:12Z" }
```
Errors: `500` `{"detail": "could not allocate token"}`.

---

### POST /api/consent
Record DPDP-aligned consent for a session. Must be accepted before any clinical data is collected.

Request:
```json
{ "session_id": "a3f1c0de-...", "accepted": true, "lang": "hi" }
```
Response `200`:
```json
{ "ok": true, "consent_id": "c-91ab...", "timestamp": "2026-12-19T09:41:20Z" }
```
Errors: `404` session not found; `400` `{"detail": "consent not accepted"}` when `accepted` is false.

---

### DELETE /api/session/{id}
Right-to-withdraw: delete **all** data and uploaded images for the session (answers, documents, summary,
alerts, consent record, stored image files).

Response `200`:
```json
{ "ok": true, "deleted": { "answers": 11, "documents": 2, "images": 2, "summary": 1, "alerts": 0 } }
```
Errors: `404` session not found.

---

### POST /api/intake/next
The core intake loop. Submit the current answer (if any), triage it, slot-fill any fields it covers, and
return the next question. Omitting `question_id`/`answer_*` (first call) returns the first question.

**Slot-filling**: a single free-text or voice answer may fill several fields at once
(e.g. `"stomach pain for three days"` → `complaint` + `site` + `onset`). Those questions are then skipped
and their fields are listed in `filled_fields`. Backbone questions come from `questions.json` in fixed
SOCRATES order; adaptive follow-ups (`is_followup: true`) are inserted by the LLM after the backbone.

Request:
```json
{
  "session_id": "a3f1c0de-...",
  "lang": "hi",
  "question_id": "onset",
  "answer_text": "do din se pet me dard",
  "answer_value": null,
  "input_mode": "voice"
}
```
- `input_mode`: `"voice" | "tap" | "text"`.
- `answer_text` for voice/text/free answers; `answer_value` for structured answers (e.g. pain scale `7`,
  body-map region `"abdomen_lower_right"`, a choice `value`).

Response `200`:
```json
{
  "question_id": "severity",
  "field": "severity",
  "question_text": "दर्द कितना तेज़ है? (0 से 10)",
  "question_audio_url": "/audio/severity_hi.mp3",
  "is_followup": false,
  "input_type": "pain_scale",
  "options": [],
  "filled_fields": ["complaint", "site", "onset"],
  "progress": 0.62,
  "done": false,
  "red_flag": null
}
```
- `input_type`: `"choice" | "multi_choice" | "body_map" | "pain_scale" | "free_text" | "yes_no" | "number"`.
- `options` (present for `choice`/`multi_choice`): `[{ "value": "fever", "label": "बुखार", "icon": "thermometer" }]`.
- `question_audio_url`: pre-rendered prompt URL, or `null` → frontend calls `/api/tts` / browser TTS.
- `red_flag`: a `TriageResult` (see below) when the submitted answer tripped triage, else `null`.
- When `done` is `true`, `question_*` fields may be `null` and the frontend proceeds to scan/summary.

Errors: `404` session not found; `422` malformed body.

---

### POST /api/triage
Standalone triage of a piece of text (also run internally by `/api/intake/next`). Deterministic
`redflag_lexicon.json` rules run first (normalise: lowercase → strip punctuation → Unicode NFC), then an LLM
double-check that may **add** reasons but may **never remove** a rule hit. Severity 9–10 on
chest/abdomen/head pain escalates to at least `"urgent"`.

Request:
```json
{ "text": "seene mein dard aur saans nahi aa rahi", "lang": "hi" }
```
Response `200` — **TriageResult**:
```json
{
  "red_flag": true,
  "level": "emergency",
  "reasons": [
    { "code": "chest_pain",     "label_en": "Chest pain",            "label_local": "सीने में दर्द", "matched": "seene mein dard" },
    { "code": "breathlessness", "label_en": "Breathing difficulty",  "label_local": "सांस नहीं आ रही", "matched": "saans nahi aa rahi" }
  ],
  "source": "rules+llm",
  "spoken_instruction_url": "/audio/stay_here_hi.mp3"
}
```
Fields:
- `red_flag`: bool.
- `level`: `"emergency" | "urgent" | "none"`.
- `reasons[]`: `{ code, label_en, label_local, matched }` — `code` is a lexicon key
  (`chest_pain`, `breathlessness`, `stroke_fast`, `unconscious`, `heavy_bleeding`, `seizure`, `self_harm`);
  `matched` is the exact substring that triggered it (empty for an LLM-only reason).
- `source`: `"rules" | "llm" | "rules+llm"`.
- `spoken_instruction_url`: pre-rendered "please stay here, staff are coming" audio for `lang`, or `null`.
  For `self_harm`, the frontend additionally shows Tele-MANAS `14416`.

Errors: `422` malformed body. (Never 500s on LLM failure — falls back to `source: "rules"`.)

---

### POST /api/ocr
Extract a scanned medical document with Gemini vision. **Multipart** form.

Form fields: `session_id` (text), `file` (image: jpg/png/heic/pdf-page).

**No-guess rule**: unreadable content → the value is `null` and `uncertain: true`. The model **never**
invents a medicine name or dose. `abnormal` uses the reference range **printed on the report first**; the
fallback table (`lab_ranges.py`) is used only when none is printed, recorded via `ref_range_source`.
`bbox` = `[ymin, xmin, ymax, xmax]` normalised to `0–1000` when the model can localise the field, else `null`.

Response `200`:
```json
{
  "doc_id": "d-7c21...",
  "doc_type": "prescription",
  "doc_date": "2026-11-02",
  "prescriber": "Dr. S. Rao",
  "image_url": "/api/documents/d-7c21.../image",
  "medications": [
    { "name": "Metformin", "dose": "500 mg", "frequency": "BD", "duration": "30 days", "route": "oral",
      "confidence": 0.82, "uncertain": false, "alternatives": [], "bbox": [120,80,180,520] },
    { "name": "Glimepiride", "dose": null, "frequency": "OD", "duration": null, "route": "oral",
      "confidence": 0.41, "uncertain": true, "alternatives": ["1 mg", "2 mg"], "bbox": [190,80,250,520] }
  ],
  "labs": [
    { "test": "HbA1c", "value": "8.2", "unit": "%", "ref_range": "4.0–5.6", "ref_range_source": "report",
      "abnormal": "high", "confidence": 0.9, "uncertain": false, "bbox": null },
    { "test": "Hemoglobin", "value": "10.2", "unit": "g/dL", "ref_range": "13.0–17.0",
      "ref_range_source": "fallback", "abnormal": "low", "confidence": 0.88, "uncertain": false, "bbox": null }
  ],
  "diagnoses": [
    { "text": "Type 2 Diabetes Mellitus", "confidence": 0.77, "uncertain": false, "bbox": null }
  ],
  "warnings": ["One medicine dose was unreadable and left blank for the doctor to verify."]
}
```
- `doc_type`: `"prescription" | "lab_report" | "diagnosis" | "discharge_summary" | "medicine_record" | "other"`.
- `abnormal`: `"high" | "low" | "normal" | "unknown"`.
- `ref_range_source`: `"report" | "fallback" | "none"`.

Errors: `404` session not found; `400` `{"detail": "unsupported file type"}`; `413` file too large;
`200` with `warnings` + `uncertain` fields when extraction is partial (never guesses to avoid an error).

---

### GET /api/documents?session_id={id}
List the OCR results scanned in a session (used by the doctor Documents tab). Each item has the same shape as
the `POST /api/ocr` response (including `image_url`, with doctor corrections and `verified` applied).

Response `200`: `{ "documents": [ <OcrResult>, ... ] }`
Errors: `404` session not found.

---

### GET /api/documents/{doc_id}/image
Return the original uploaded image bytes (session-scoped; served only for the owning session's doctor view).

Response `200`: the image (`image/jpeg` or `image/png`).
Errors: `404` document/image not found or already deleted (session withdrawn/expired).

---

### PUT /api/documents/{doc_id}
Apply doctor corrections to extracted fields. Each correction is appended to an audit log with a timestamp
and the corrected item is marked `verified`.

Request:
```json
{
  "corrections": [
    { "path": "medications[1].dose", "old": null, "new": "2 mg" },
    { "path": "labs[0].value",       "old": "8.2", "new": "8.2" }
  ]
}
```
Response `200`:
```json
{
  "ok": true,
  "doc_id": "d-7c21...",
  "applied": [
    { "path": "medications[1].dose", "old": null, "new": "2 mg",
      "verified": true, "by": "doctor", "timestamp": "2026-12-19T10:42:03Z" }
  ]
}
```
Errors: `404` document not found; `422` bad `path`.

---

### GET /api/timeline/{session_id}
Chronological merge of scanned documents (by document date) and the intake, with abnormal/uncertain flags.

Response `200`:
```json
{
  "events": [
    { "date": "2026-11-02", "type": "medication", "title": "Metformin 500 mg",
      "detail": "BD · 30 days", "abnormal": false, "uncertain": false, "source_doc_id": "d-7c21..." },
    { "date": "2026-11-02", "type": "lab", "title": "HbA1c 8.2%",
      "detail": "High (ref 4.0–5.6)", "abnormal": true, "uncertain": false, "source_doc_id": "d-7c21..." },
    { "date": "2026-12-19", "type": "intake", "title": "Lower-right abdominal pain, 3 days",
      "detail": "Severity 7/10", "abnormal": false, "uncertain": false, "source_doc_id": null }
  ]
}
```
- `type`: `"medication" | "lab" | "diagnosis" | "visit" | "intake"`.

Errors: `404` session not found.

---

### POST /api/summary/{session_id}
Generate the physician summary from stored answers + documents. Deterministic fields are assembled directly;
`narrative_en` and `patient_quotes` come from the LLM (template fallback if unavailable).

Request: empty body (`{}`).
Response `200` — **Summary** (see shape under PUT).
Errors: `404` session not found.

### PUT /api/summary/{session_id}
Save doctor edits to the summary. Setting `review_status` to `"approved"` records the approval.

Request / Response `200` — **Summary**:
```json
{
  "patient": { "name": "Ravi Kumar", "age": 52, "sex": "M", "language": "te", "token": "OPD-041" },
  "chief_complaint": "Lower-right abdominal pain",
  "duration": "3 days",
  "hpi_socrates": {
    "site": "Lower-right abdomen",
    "onset": "Gradual, 3 days ago",
    "character": "Cramping",
    "radiation": "None",
    "associations": "Nausea, fever",
    "time_course": "Constant, worsening",
    "exacerbating_relieving": "Worse after eating; no relief",
    "severity": "7/10"
  },
  "red_flags": [],
  "current_medications": [
    { "name": "Metformin", "dose": "500 mg", "frequency": "BD", "route": "oral", "verified": true }
  ],
  "allergies": [],
  "past_history": ["Diabetes", "Hypertension"],
  "abnormal_reports": ["HbA1c 8.2% (high)", "Hemoglobin 10.2 g/dL (low)"],
  "ayush": {
    "vaya": "Madhyama (adult)",
    "pramana": { "height_cm": 170, "weight_kg": 74, "bmi": 25.6 },
    "ahara_shakti": "Moderate appetite",
    "vyayama_shakti": "Tires easily",
    "satmya": "Mixed diet, tolerates spicy food",
    "prakriti_indicative": "Pitta-leaning (indicative, confirm clinically)",
    "for_physician": ["sara", "samhanana", "sattva", "vikriti"]
  },
  "clinical_observations": "",
  "narrative_en": "52-year-old man with 3 days of cramping lower-right abdominal pain, 7/10, with nausea and fever...",
  "patient_quotes": [
    { "lang": "te", "text": "నాకు మూడు రోజులుగా కడుపు నొప్పి ఉంది" }
  ],
  "review_status": "pending_physician",
  "generated_at": "2026-12-19T09:52:00Z",
  "disclaimer": "Assists intake — not a medical diagnosis."
}
```
- `review_status`: `"pending_physician" | "approved"`.
- `ayush.for_physician` lists items marked for physician examination (editable on the doctor page).

Errors: `404` session not found; `422` malformed Summary.

---

### GET /api/fhir/{session_id}
Return a validated **HL7 FHIR R4 Bundle** (`type: "collection"`). Resource types included: `Patient`
(ABHA identifier = labelled mock), `Encounter`, `Condition` (chief complaint, `verificationStatus:
"provisional"`), `Observation` (pain severity LOINC `72514-3`; one per lab value; clinical-observations
note), `MedicationStatement` (per medicine, with verification status), `AllergyIntolerance`, `Flag`
(red flags), `Consent`, `DocumentReference` (per scanned document, metadata only). LOINC/SNOMED codes only
where confident. The bundle is validated with `fhir.resources` before it is returned.

Response `200`:
```json
{
  "resourceType": "Bundle",
  "type": "collection",
  "entry": [
    { "resource": { "resourceType": "Patient", "identifier": [{ "system": "https://healthid.abdm.gov.in", "value": "mock-ABHA-91-1234-5678-9012" }] } },
    { "resource": { "resourceType": "Encounter", "status": "finished" } },
    { "resource": { "resourceType": "Condition", "verificationStatus": { "coding": [{ "code": "provisional" }] } } }
  ]
}
```
Errors: `404` session not found; `500` `{"detail": "FHIR build failed validation"}` (should not happen in
normal flow — tests fail loudly if a bundle is invalid).

### GET /api/fhir/{session_id}/validate
Validate the session's bundle with the `fhir.resources` R4 models and report the result (drives the
"FHIR R4 ✓ valid" badge).

Response `200`:
```json
{ "valid": true, "errors": [] }
```
or
```json
{ "valid": false, "errors": ["Observation.value[x]: missing required value", "Condition.subject: unresolved reference"] }
```
Errors: `404` session not found.

---

### GET /api/alerts/stream
Server-Sent Events stream of staff alerts for the doctor dashboard. `Content-Type: text/event-stream`.
Emits a keep-alive comment ping every 15s.

Stream body (each SSE `data:` line is one JSON object):
```
: ping

data: {"type":"alert","alert_id":"al-55...","session_id":"b2...","level":"emergency","name":"Lakshmi Devi","token":"OPD-042","kiosk_id":"03","reasons":[{"code":"chest_pain","label_en":"Chest pain","label_local":"सीने में दर्द","matched":"severe chest pain"}],"status":"awaiting_ack","created_at":"2026-12-19T09:41:40Z"}

data: {"type":"alert_update","alert_id":"al-55...","status":"acknowledged","staff_name":"Nurse Priya","updated_at":"2026-12-19T09:41:58Z"}
```
- `type`: `"alert"` (new) or `"alert_update"` (status change).
- `status`: `"awaiting_ack" | "acknowledged" | "resolved"`.
Errors: connection closes on server shutdown; client reconnects.

---

### POST /api/alerts/{alert_id}/ack
Acknowledge an alert from the dashboard. Publishes an `alert_update` on the stream; the kiosk sees it via
`GET /api/session/{id}/alert` and shows "Staff is coming".

Request:
```json
{ "staff_name": "Nurse Priya" }
```
Response `200`:
```json
{ "alert_id": "al-55...", "status": "acknowledged", "staff_name": "Nurse Priya", "updated_at": "2026-12-19T09:41:58Z" }
```
Errors: `404` alert not found.

### POST /api/alerts/{alert_id}/resolve
Mark an acknowledged alert resolved. Empty body.
Response `200`:
```json
{ "alert_id": "al-55...", "status": "resolved", "updated_at": "2026-12-19T09:47:10Z" }
```
Errors: `404` alert not found.

---

### GET /api/session/{id}/alert
Kiosk polls this (every ~2s) to learn whether its emergency has been acknowledged (used when SSE is not
wired on the kiosk side).

Response `200`:
```json
{ "alert_id": "al-55...", "level": "emergency", "status": "acknowledged", "staff_name": "Nurse Priya" }
```
or when there is no active alert:
```json
{ "alert_id": null, "status": "none" }
```
Errors: `404` session not found.

---

### GET /api/queue
Doctor queue, sorted **emergency → urgent → oldest**.

Response `200`:
```json
[
  { "session_id": "b2...", "name": "Lakshmi Devi", "age": 61, "token": "OPD-042", "language": "hi",
    "chief_complaint": "Severe chest pain, cannot breathe", "red_flag_level": "emergency",
    "review_status": "pending_physician", "created_at": "2026-12-19T09:41:40Z" },
  { "session_id": "a3...", "name": "Ravi Kumar", "age": 52, "token": "OPD-041", "language": "te",
    "chief_complaint": "Lower-right abdominal pain", "red_flag_level": "none",
    "review_status": "approved", "created_at": "2026-12-19T09:30:10Z" }
]
```
- `red_flag_level`: `"emergency" | "urgent" | "none"`.
Errors: none (empty array when no patients).

---

### POST /api/stt
Speech-to-text. **Multipart** form: `file` (audio: webm/wav/m4a), `lang`.

Response `200`:
```json
{ "text": "naaku moodu rojulaga kadupu noppi undi", "language_detected": "te", "provider": "elevenlabs" }
```
- `provider`: `"elevenlabs" | "none"`. When no provider is configured, returns `provider: "none"` with
  `text: ""` so the frontend falls back to the browser `SpeechRecognition`.
Errors: `400` unsupported audio; `200` with `provider: "none"` on upstream failure (never blocks intake).

---

### POST /api/tts
Text-to-speech. Returns `audio/mpeg` bytes.

Request:
```json
{ "text": "दर्द कब से है?", "lang": "hi" }
```
Response `200`: binary `audio/mpeg`.
Errors: `503` `{"detail": "no voice provider"}` when none is configured **by design** → the frontend uses
the browser `speechSynthesis`. `400` on empty text.

---

### POST /api/demo/load?patient=routine|emergency
Load a fictional demo patient (from `data/demo_patients.json`) into a fresh session, fully populated
(answers, documents, summary; emergency also raises its alert).

Query: `patient=routine` (Ravi Kumar, Telugu) or `patient=emergency` (Lakshmi Devi, Hindi).
Response `200`:
```json
{ "session_id": "a3f1c0de-..." }
```
Errors: `400` `{"detail": "unknown patient"}` for any other value.

---

### GET /api/health
Liveness + provider readiness (judges can confirm what is configured).

Response `200`:
```json
{ "ok": true, "llm": true, "voice": true }
```
- `llm`: a Gemini (or Groq fallback) key is configured.
- `voice`: an ElevenLabs provider is configured (`false` → browser STT/TTS fallback in use).
Errors: none (returns `ok: true` whenever the process is up; `llm`/`voice` may be `false`).
