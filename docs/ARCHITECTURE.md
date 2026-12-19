# ARCHITECTURE.md — MediKiosk

> Read before touching any endpoint or service. Contracts are in `docs/API.md`.
> One Render web service: a multi-stage Docker image where node builds the SPA and python (FastAPI) serves
> both the API and the static bundle. Same origin, no CORS.

## 1. System diagram
```mermaid
flowchart TD
  subgraph Browser["Browser (laptop-first)"]
    K["Kiosk SPA<br/>React+TS+Vite"]
    D["Doctor dashboard SPA"]
  end

  subgraph Render["Render web service (one container)"]
    ST["Static SPA (frontend/dist)"]
    API["FastAPI /api/*"]
    subgraph SVC["services/"]
      LLM["llm.py (Gemini)"]
      SOC["socrates.py + followups.py"]
      RF["redflags.py (rules first)"]
      OCRs["ocr_service.py"]
      FHIRb["fhir_builder.py"]
      BUS["alerts_bus.py (in-memory pub/sub)"]
      VOICE["voice/ (ElevenLabs | None)"]
    end
    DB[("SQLite<br/>sessions, answers, documents,<br/>corrections, summaries, consents, alerts")]
    IMG[("storage/ images<br/>(session-scoped, git-ignored)")]
  end

  EL["ElevenLabs<br/>(ears + mouth: Scribe STT, TTS)"]
  GEM["Google Gemini<br/>(understanding: slot-fill, triage check,<br/>follow-ups, OCR vision, narrative)"]

  K -->|intake, stt, tts, ocr| API
  D -->|queue, summary, fhir| API
  D <==>|SSE /api/alerts/stream| BUS
  K -->|poll /session/{id}/alert| API
  API --> SVC
  SOC --> LLM
  RF --> LLM
  OCRs --> LLM
  LLM <--> GEM
  VOICE <--> EL
  API --> DB
  OCRs --> IMG
  RF --> BUS
  ST -.serves.-> K & D
```
**Roles:** ElevenLabs = ears and mouth (STT/TTS). Gemini = understanding (slot-filling, triage double-check,
follow-ups, OCR vision, narrative). FastAPI = clinical workflow, deterministic safety rules, and alerts.

## 2. Components
- **FastAPI app** (`backend/app`): `main.py` (app + SPA static mount + SPA fallback), `config.py`
  (pydantic-settings reads env), `db.py`, `models.py` (Pydantic v2 for every request/response), `routers/*`.
- **services/llm.py:** single choke-point for Gemini (`google-genai`). `generate_json(prompt, schema,
  images=None)` → validated Pydantic object; JSON mode, 20s timeout, 1 retry, then raise `LLMUnavailable`.
  Optional Groq fallback. No other file calls an LLM directly.
- **services/voice/:** `base.py` interface, `elevenlabs.py` (Scribe STT + TTS; model IDs from env, chosen to
  cover Telugu+Tamil — verify against current ElevenLabs docs), `none.py` (frontend uses browser speech).
- **Deterministic services:** `redflags.py`, `lab_ranges.py`, `socrates.py` run without any network.

## 3. Data model (SQLite)
| Table | Key fields |
|---|---|
| `sessions` | id, token "OPD-0xx", kiosk_id, lang, created_at, expires_at |
| `consents` | id, session_id, accepted, lang, timestamp |
| `answers` | id, session_id, question_id, field, value, raw_text, lang, input_mode, created_at |
| `documents` | id, session_id, doc_type, doc_date, prescriber, image_path, extracted_json, created_at |
| `corrections` | id, document_id, path, old, new, verified, by, timestamp (audit log) |
| `summaries` | session_id, json, review_status, generated_at, approved_by, approved_at |
| `alerts` | id, session_id, level, name, token, kiosk_id, reasons_json, status, created_at, ack_by, ack_at |
Images live in `backend/storage/<session_id>/` (git-ignored), deleted on withdrawal or expiry (24h demo).

## 4. Intake state machine
```
consent → language → identity(name,age,sex) → chief_complaint
      → SOCRATES backbone: site→onset→character→radiation→associations→timing→exac_relieving→severity
      → adaptive follow-ups (≤2, LLM) → allergies → current_meds(scan) → past_history
      → [optional] AYUSH block → done
```
- Backbone order is fixed and comes from `data/questions.json` (reliable, pre-renderable audio).
- Each answer: **triage first**, then **slot-fill** (one free-text/voice answer can fill several fields;
  filled questions are skipped via `filled_fields`), then advance. `applies_if` skip rules on backbone items.
- If the LLM is down: store raw text, keep walking the backbone + taps. Flow never blocks on the LLM.

## 5. Red-flag pipeline (rules BEFORE the LLM — safety-critical)
```
normalise(text): lowercase → strip punctuation → Unicode NFC
  → match data/redflag_lexicon.json per lang + English terms (code-mixing)   # deterministic, instant
  → LLM double-check: may ADD reasons, may NEVER remove a rule hit           # best-effort, optional
  → severity 9–10 on chest/abdomen/head pain ⇒ at least "urgent"
  → emit TriageResult{red_flag, level, reasons[], source}
  → on emergency/urgent: create alert → alerts_bus.publish → SSE to dashboard
```
Runs inside **every** `/api/intake/next` and standalone at `/api/triage`. Rules guarantee we never miss a
listed emergency even with no network. Codes: chest_pain, breathlessness, stroke_fast, unconscious,
heavy_bleeding, seizure, self_harm (self_harm also surfaces Tele-MANAS 14416).

## 6. OCR pipeline
```
upload (multipart) → save image to storage/<session>/ → Gemini vision with strict schema
  → per-field {confidence, uncertain, alternatives, bbox?}  # NEVER guess: unreadable ⇒ value null + uncertain
  → abnormal flag: reference range printed on report FIRST, lab_ranges.py fallback SECOND (record ref_range_source)
  → persist extracted_json → merge into timeline by doc_date
Doctor review: original image beside extraction; amber uncertain fields; edits logged in `corrections`.
```

## 7. FHIR mapping + validation
`fhir_builder.py` builds an R4 **Bundle** (type `collection`): Patient (ABHA id = labelled mock), Encounter,
Condition (chief complaint, verificationStatus `provisional`), Observation (pain severity LOINC 72514-3; one
per lab value; clinical-observations note), MedicationStatement (per med, with verification), AllergyIntolerance,
Flag (red flags), Consent, DocumentReference (metadata only). LOINC/SNOMED only where confident. Every bundle
is validated with **`fhir.resources`** R4 models before `/api/fhir/{id}` returns; `/validate` reports
`{valid, errors[]}`. Tests fail loudly on invalid output.

## 8. Real-time staff alerts (SSE)
`alerts_bus.py` is an in-memory async pub/sub (list of subscriber queues). `GET /api/alerts/stream` yields
`text/event-stream` with `alert` / `alert_update` events and a keep-alive ping every 15s. Dashboard subscribes;
kiosk polls `GET /api/session/{id}/alert` every 2s (SSE optional there). Ack/resolve publish `alert_update`.
In-memory is fine for one Render instance; documented as a single-instance assumption.

## 9. Deployment
Multi-stage `Dockerfile`: stage 1 `node:20` builds `frontend/dist`; stage 2 `python:3.11-slim` installs
`backend/requirements.txt`, copies the app + built SPA, runs `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
`render.yaml` = one free web service, health check `GET /api/health`. Free tier sleeps when idle → warm it a
few minutes before judging (see CHECKLIST + DEMO).

## 10. Environment variables
`GEMINI_API_KEY`, `GEMINI_MODEL`, `GROQ_API_KEY`, `GROQ_MODEL` (optional fallback),
`ELEVENLABS_API_KEY`, `ELEVEN_VOICE_ID`, `ELEVEN_STT_MODEL`, `ELEVEN_TTS_MODEL`, `DEMO_MODE`.
All read via `config.py`; never hardcoded; `.env` git-ignored; `.env.example` holds placeholders only.
`/api/health` reports `{ok, llm, voice}` so judges can see which providers are configured.
