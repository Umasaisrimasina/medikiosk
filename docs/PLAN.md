# PLAN.md — MediKiosk build plan (deadline 2:50 PM, 19 Dec)

> Claude CLI planned this; **Kiro builds everything**. This file is the timeline, the two-terminal task
> lists (mirroring `docs/KIRO_BUILD.md`), merge points, teammate jobs and the cut order.
> Contracts live in `docs/API.md` — the only place the two Kiro terminals meet.

## 1. Timeline & checkpoints
| Time | Gate | What must be true |
|---|---|---|
| ~10:30 | **Step 0 scaffold** pushed | Repo scaffolded per layout; `/api/health` ok; SPA served; Docker + render.yaml; README skeleton. Render web service created. |
| 10:30–11:45 | Parallel build | Terminal 1 (backend) + Terminal 2 (frontend) running on worktrees; first merges landing. |
| **11:45** | **Checkpoint 1** (Step 3) | Branches merged to main; mocks off; pytest + FE build green; full walk-through (taps + voice + scan + doctor + FHIR + chest-pain alert) on Render. |
| **1:15** | **Feature freeze + harden** (Step 4) | **All P0 done and deployed by 1:15** (per FEATURES.md). No new features after this. Timeouts/fallbacks, demo loader, no secrets, viewport checks, README. |
| 1:15–2:15 | P1/P2 only if green | Documents review, follow-ups, AYUSH, Tamil, eval scripts, polish. |
| **2:15** | **Final check** (Step 5) | Deployed URL end-to-end with both demo patients + one live voice intake. Record final commit hash. No refactors. |
| **2:40** | **Submit** | Form submitted: live URL, repo access, README, PPT, team details, commit hash. |
| **2:50** | **Hard deadline** | Nothing lands after this. Warm the Render URL (free tier sleeps). |

## 2. Two parallel Kiro terminals (worktrees)
After Step 0 is pushed, from the repo root:
```bash
git worktree add ../medikiosk-backend  -b feat/backend
git worktree add ../medikiosk-frontend -b feat/frontend
```
Terminal 1 → `../medikiosk-backend` → Kiro → Step 1. Terminal 2 → `../medikiosk-frontend` → Kiro → Step 2.
Third terminal in the main folder for Steps 3–5. They integrate **only** through `docs/API.md`.
Frontend uses `VITE_USE_MOCKS` (contract-shaped mocks) until backend endpoints hit main.

### Terminal 1 — backend (`backend/` + `scripts/`), build order
P0 first. ⇢ MERGE to main after steps 4, 8, 11.
1. `services/llm.py` — Gemini `generate_json(prompt, schema, images=None)`, JSON mode, 20s timeout, 1 retry, `LLMUnavailable`; optional Groq fallback.
2. `data/questions.json` (SOCRATES backbone, en/hi/te/ta, icons, `applies_if`, 12-symptom grid) + `data/redflag_lexicon.json` (all phrases per language + English for code-mixing).
3. Sessions (token OPD-0xx, kiosk_id), consent, withdrawal (delete data+images); `services/socrates.py` + `POST /api/intake/next` with **slot-filling** (one answer fills many fields; filled skipped; `filled_fields`); no-LLM fallback = store raw, continue backbone.
4. `services/redflags.py` + `POST /api/triage` (normalise→lexicon→LLM add-only); `services/alerts_bus.py` + `routers/alerts.py` (create on emergency/urgent; SSE `/api/alerts/stream` 15s pings; `/ack`, `/resolve`; `/api/session/{id}/alert`). **⇢ MERGE**
5. `services/voice/` base + `ElevenLabsProvider` (STT+TTS, models supporting Telugu+Tamil from env) + `NoneProvider`; `POST /api/stt`, `POST /api/tts` (stt→provider "none" on fail; tts→503).
6. `services/ocr_service.py` + `POST /api/ocr` (Gemini vision, exact schema, per-field confidence/uncertain/alternatives/bbox; **never guess**; printed range first, `lab_ranges.py` fallback; image in `storage/` session-scoped); `GET /api/documents/{id}/image`, `PUT /api/documents/{id}` (corrections logged).
7. `GET /api/timeline/{id}` — merge documents (by doc date) + intake with abnormal/uncertain flags.
8. `POST/PUT /api/summary/{id}` (deterministic fields + LLM narrative_en/patient_quotes; template fallback; language, duration, review_status, clinical_observations, verified meds, AYUSH block); `GET /api/queue` (emergency→urgent→oldest). **⇢ MERGE**
9. `services/fhir_builder.py` + `GET /api/fhir/{id}` + `/validate` — R4 Bundle, `fhir.resources` (fail loudly in tests).
10. `POST /api/demo/load` from `data/demo_patients.json` — Ravi Kumar (Telugu, routine, uncertain dose + HbA1c 8.2% high + Hb 10.2 low; synthetic images via Pillow in `data/demo_docs/`) + Lakshmi Devi (Hindi, emergency, kiosk 03).
11. pytest — lexicon hits/negatives per language, slot-fill skip logic (mock LLM), summary without LLM, FHIR validation, alert lifecycle. **⇢ MERGE**
12. *(P1)* `services/followups.py` — ≤2 LLM follow-ups in patient language (reject advice/diagnosis); via `/api/intake/next` `is_followup=true` + live TTS.
13. *(P1)* `scripts/prerender_audio.py --provider elevenlabs|chatterbox --lang en,hi,te,ta` → `frontend/public/audio/{prompt_id}_{lang}.mp3` (Chatterbox en/hi only, lazy import, mps); endpoints return audio URLs when files exist.
14. *(P1)* `scripts/eval_asr.py` (WER + capture accuracy, clean vs noisy) + `scripts/eval_ocr.py` (field P/R) → `docs/EVAL_RESULTS.md`.

### Terminal 2 — frontend (`frontend/`), build order
Laptop-first (1280–1536) per Design.md §3/§5. P0 first. ⇢ MERGE after steps 4, 7, 10.
1. `styles/tokens.css` (§2) + Tailwind map, fonts (Inter, Noto Sans Devanagari/Telugu/Tamil, Noto Serif), `i18n/strings.ts` (en/hi/te/ta), components in Design.md §4.
2. K0 Welcome (consent + 4 spoken language cards) → K2 Home (dashboard, 12-symptom grid) → K4 question flow (stepper, QuestionCard, BodyMap, IconGrid, PainScale, yes/no).
3. K3 Voice — `voice/voice.ts` getUserMedia (echoCancel/noiseSuppress/AGC), push-to-talk + space, MediaRecorder → `/api/stt`, SpeechRecognition fallback (en/hi/te/ta-IN), confirm chips, icon flow after 2 fails; question audio via `/api/tts`→speechSynthesis; `filled_fields` "✓ understood" chips.
4. `RedFlagOverlay` — opens on any `red_flag.level=="emergency"`, plays spoken instruction, polls `/api/session/{id}/alert` 2s → "Staff is coming"; Tele-MANAS card for self_harm. **⇢ MERGE**
5. K5 Scan — drag-drop + file picker, `POST /api/ocr`, MedCards (amber uncertain), lab card abnormal values; K7 Done with token.
6. Doctor D1 — queue (`/api/queue`, 5s) + SSE `/api/alerts/stream`: StaffAlertToast, chime (repeat 10s until ack), pinned Alert card Acknowledge→Resolve, tab-title flash.
7. Doctor D2 — header, Summary tab (facts row, editable SOCRATES, quotes, red flags, clinical observations), RecordTile grid, Timeline tab, sticky bar: Download FHIR + "FHIR R4 ✓ valid" badge, Approve. **⇢ MERGE**
8. *(P1)* Documents tab `DocumentReview` — image beside extracted table, amber uncertain, edit+Verify → `PUT /api/documents/{id}`; bbox overlays (P2).
9. *(P1)* AYUSH kiosk block + AYUSH tab (physician-only items editable).
10. *(P1)* Polish — motion, empty/error/loading states, hidden Demo button (long-press top-right), pixel checks 1366×768 / 1536×864, phone sanity. **⇢ MERGE**
11. *(P2)* live interim transcript, print view, webcam capture, `/styleguide`.

## 3. Merge points
| Merge | Backend lands | Frontend lands |
|---|---|---|
| **Merge A** (BE4 / FE4) | LLM, questions+lexicon, sessions/consent/intake+slot-fill, triage+alerts+SSE | tokens+components, K0/K2/K4, K3 voice, RedFlagOverlay |
| **Merge B** (BE8 / FE7) | voice, OCR+documents, timeline, summary+queue | K5 Scan+Done, Doctor D1 queue+alerts, Doctor D2 summary+FHIR |
| **Merge C** (BE11 / FE10) | FHIR+validate, demo loader, pytest | Documents, AYUSH, polish |
| Checkpoint 1 (11:45, Step 3) | — both branches merged to main, mocks off, pytest+build green, Render verified — | |

## 4. Teammate tasks (no coding agent — Samsung + ASUS)
- **Now / before 10:30:** get Gemini API key (Google AI Studio) + ElevenLabs API key + voice ID → send **privately** to the Mac owner (never in a group chat or the repo). Ask a coordinator if the paid ElevenLabs account is allowed.
- **By 10:30:** make 2 **fake** handwritten prescriptions (Indian format: doctor, date, Rx, 3–4 meds w/ OD/BD/TDS) + 1 fake printed lab report (2 abnormal values); photograph them for the demo.
- Record **12 short OPD phrases** in Telugu/Hindi/English + code-mixed (WAV/M4A), once quiet + once with background hospital noise, with exact transcripts, for the ASR eval.
- **Telugu + Tamil native speakers:** check translated strings and the emergency phrase list once Kiro writes them (correctness risk for triage + ASR).
- **ASUS failover:** clone the repo, `git pull` every 30 min, ready to take over if the Mac fails.
- **Every merge to main:** open the Render URL on a phone, run the flow, log bugs for the Mac owner.
- Each teammate picks **two files** they can explain to judges (e.g. `redflags.py`, `fhir_builder.py`).
- **From 1:15:** build the PPT (8 slides), verify README acknowledgements, rehearse the demo; **record the 90s backup video at ~2:20**.

## 5. Cut order if behind
Cut **P2 first**, then **P1 from the bottom of its list up**. Within the UI, follow Design.md §5 cut order:
grain → DateStrip → ActionSheet → karaoke fade-up → audio-reactive waveform (CSS loop instead).
**Never cut:** the gradient+card look, `QuestionCard`, `RedFlagOverlay`, `MedCard`, doctor Summary + `RecordTile`s,
and the P0 spine — consent, 4-language intake, red-flag triage + real-time staff alert, OCR, timeline,
editable summary + Approve, validated FHIR, both demo patients, deployed on Render.
