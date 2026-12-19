# Kiro build prompts (Kiro CLI builds EVERYTHING)

## Model
Use **`claude-opus-5.5` (2.00x)** for the whole build: best code quality per prompt, and fewer broken
attempts saves both time and credits. Your credit pool is large enough for a 5-hour build on it.
Watch the usage % in the Kiro status bar: if it passes **60% before 1 PM**, switch to
**`claude-sonnet-5` (1.30x)** for the remaining UI polish. `auto` (1.00x) works but picks the model for you,
so quality varies between steps; avoid it today.
Do **not** use: `claude-fable-5.1` (6.00x) or `gpt-5.6-sol` (4.40x) (too expensive for this), or the
"experimental preview" models (qwen3-coder-next, minimax, deepseek) (too risky on a deadline).

## Running two Kiro terminals in parallel (recommended: halves the build time)
From the repo root, after Step 0 is pushed:
```bash
git worktree add ../medikiosk-backend -b feat/backend
git worktree add ../medikiosk-frontend -b feat/frontend
```
Terminal 1: `cd ../medikiosk-backend` → start Kiro → paste Step 1 (backend).
Terminal 2: `cd ../medikiosk-frontend` → start Kiro → paste Step 2 (frontend).
They only meet through docs/API.md. Each merges to main at its marked points.
Use a third terminal in the main repo folder for Steps 3–5.

## Clear-terminal rule
Every prompt below ends by printing `🧹 SAFE TO CLEAR THIS TERMINAL …` once its work is committed.
When you see it, run `/clear` (or open a fresh Kiro session) and paste the next prompt. Fresh context
keeps Kiro fast and cheaper; everything it needs is in the docs and git.

---

## Step 0: scaffold (main repo folder, one terminal) · target 10:30
```
Read .kiro/steering/*.md and docs/ARCHITECTURE.md, docs/API.md fully. Scaffold the MediKiosk repo exactly per the "Repo layout" section.

1. Backend: FastAPI app in backend/app with config.py (pydantic-settings reading env vars),
   GET /api/health, and stub routers for every endpoint in "API contracts" returning
   correctly-shaped placeholder JSON (so the frontend can integrate immediately).
   Pydantic models for every request/response in backend/app/models.py.
2. Frontend: Vite + React + TS + Tailwind in frontend/, with the Noto Sans and Noto Sans
   Devanagari fonts, React Router routes: / (Consent), /language, /kiosk, /done, /doctor,
   /doctor/:id. A typed api/client.ts matching the contracts. Placeholder pages.
3. FastAPI serves frontend/dist at / with an SPA fallback to index.html; /api/* goes to the routers.
4. Multi-stage Dockerfile (node:20 build → python:3.11-slim runtime, uvicorn on $PORT),
   render.yaml for a free web service, .env.example with placeholder values only,
   .gitignore (node_modules, dist, .env, __pycache__, *.db).
5. README.md skeleton: project summary, architecture diagram (mermaid), setup and run,
   env vars, Acknowledgements section listing every third-party library, API and model.

Make 4–6 small logical commits (backend skeleton, frontend skeleton, static serving,
docker+render, readme). Then give me the exact Render setup steps and env vars to add.
Do not implement features yet.
When done and pushed, print the 🧹 SAFE TO CLEAR line.
```

## Step 1: backend (Terminal 1, worktree ../medikiosk-backend)
```
Read .kiro/steering/*.md, docs/FEATURES.md, docs/API.md, docs/ARCHITECTURE.md and docs/TESTCASES.md fully.
You own the ENTIRE backend (backend/ and scripts/). Do not touch frontend/. Build all P0 items first.
Commit after every step; merge to main after steps 4, 8 and 11 (marked ⇢ MERGE).

1. services/llm.py: Gemini client (google-genai): generate_json(prompt, schema, images=None) → validated
   Pydantic object; JSON mode, 20s timeout, 1 retry, raises LLMUnavailable. Optional Groq fallback.
2. data/questions.json (backbone in SOCRATES order, text_en/hi/te/ta, simple spoken wording, icons,
   applies_if skip rules, the 12-symptom grid) and data/redflag_lexicon.json (all phrases from
   PROJECT_CONTEXT "Emergency detection", per language + English for code-mixing).
3. Sessions (token OPD-0xx, kiosk_id), consent, withdrawal (deletes data + images), and
   services/socrates.py + POST /api/intake/next with SLOT-FILLING: the LLM extracts every field it can
   from a free-text/voice answer (handles code-mixed speech); filled questions are skipped; returns
   filled_fields. Fallback without LLM: store raw text, continue the backbone.
4. services/redflags.py + POST /api/triage: normalise (lowercase, strip punctuation, NFC), match the
   lexicon, then the LLM double-check (may add, never remove). Runs on EVERY intake answer.
   services/alerts_bus.py + routers/alerts.py: create an alert on emergency/urgent; GET /api/alerts/stream
   (SSE, keep-alive pings every 15s); POST /api/alerts/{id}/ack and /resolve; GET /api/session/{id}/alert.
   ⇢ MERGE
5. services/voice/: base interface, ElevenLabsProvider (STT + TTS; check the current docs and choose
   models that support Telugu and Tamil; model IDs come from env), NoneProvider. POST /api/stt, /api/tts
   (10s timeout; on failure stt returns provider "none", tts returns 503 so the browser takes over).
6. services/ocr_service.py + POST /api/ocr: Gemini vision with the exact schema in docs/API.md: per-field
   confidence, uncertain flag, alternatives, optional bbox (0–1000). NEVER guess: unreadable → null +
   uncertain. Prefer the reference range printed on the report; services/lab_ranges.py only as a fallback
   (record ref_range_source). Keep the image in backend/storage/ (git-ignored) for the session only.
   GET /api/documents/{id}/image and PUT /api/documents/{id} (corrections logged with timestamps).
7. GET /api/timeline/{id}: merge documents (by document date) and intake into events, with abnormal and
   uncertain flags.
8. POST/PUT /api/summary/{id}: deterministic fields from answers and documents + LLM narrative_en and
   patient_quotes (fallback: template). Fields per docs/API.md incl. language, duration, review_status,
   clinical_observations, verified medicines, AYUSH block. GET /api/queue (emergency → urgent → oldest).
   ⇢ MERGE
9. services/fhir_builder.py + GET /api/fhir/{id} + GET /api/fhir/{id}/validate: R4 Bundle per
   PROJECT_CONTEXT, validated with fhir.resources (fail loudly in tests).
10. POST /api/demo/load with data/demo_patients.json: Ravi Kumar (Telugu, routine, with a scanned
    prescription that has one uncertain dose and a lab report with HbA1c 8.2% high and Hb 10.2 low; put
    two synthetic document images in data/demo_docs/ generated with Pillow) and Lakshmi Devi (Hindi,
    emergency, kiosk 03).
11. pytest: lexicon hits per language + negatives ("blood test", "no chest pain now" handled sensibly),
    slot-filling skip logic (mock LLM), summary without LLM, FHIR validation, alert lifecycle.
    ⇢ MERGE
12. P1: services/followups.py: after the backbone, at most 2 LLM follow-up questions in the patient's
    language (schema = one question string + input_type; reject anything containing advice/diagnosis);
    served through /api/intake/next with is_followup=true and live TTS.
13. P1: scripts/prerender_audio.py --provider elevenlabs|chatterbox --lang en,hi,te,ta: backbone questions,
    language names and the emergency instruction ("stay_here", "staff_coming") →
    frontend/public/audio/{prompt_id}_{lang}.mp3 (Chatterbox only for en/hi; lazy import; device "mps").
    /api/intake/next and TriageResult return the audio URLs when files exist.
14. P1: scripts/eval_asr.py (WER + symptom/duration/medication capture accuracy, clean vs noisy clips from
    data/eval/asr/, ground truth CSV) and scripts/eval_ocr.py (field precision/recall vs ground-truth JSON in
    data/eval/ocr/); write results to docs/EVAL_RESULTS.md.

Keep functions small, with docstrings. Never hardcode keys. After every ⇢ MERGE and at the end, print the
🧹 SAFE TO CLEAR line with the next step number.
```

## Step 2: frontend (Terminal 2, worktree ../medikiosk-frontend)
```
Read .kiro/steering/*.md, docs/FEATURES.md, docs/Design.md (all of it, and look at every image in
docs/design-references/), docs/API.md and docs/TESTCASES.md fully. You own the ENTIRE frontend
(frontend/). Do not touch backend/. Build LAPTOP-FIRST (1280–1536px) exactly per Design.md §3 and §5;
phone is secondary. Until backend endpoints are on main, use VITE_USE_MOCKS with contract-shaped mocks
in api/client.ts. Build all P0 first. Commit after every step; merge to main after steps 4, 7 and 10.

1. styles/tokens.css (Design.md §2) + Tailwind mapping, fonts (Inter, Noto Sans Devanagari/Telugu/Tamil,
   Noto Serif), i18n/strings.ts with en/hi/te/ta, and the components in Design.md §4.
2. K0 Welcome: consent (DPDP-aligned wording) + 4 spoken language cards → K2 Home (dashboard pattern,
   12-symptom grid) → K4 question flow (stepper, QuestionCard, BodyMap, IconGrid, PainScale, yes/no).
3. Voice (K3): voice/voice.ts: getUserMedia with echoCancellation, noiseSuppression, autoGainControl;
   push-to-talk (button + space bar); MediaRecorder → POST /api/stt; fallback to SpeechRecognition with
   the right locale (en-IN, hi-IN, te-IN, ta-IN); confirm-transcript chips; after 2 failed recognitions
   suggest the icon flow. Question audio: question_audio_url → POST /api/tts → speechSynthesis.
   Show filled_fields as small "✓ understood" chips so the patient sees slot-filling working.
4. RedFlagOverlay: opens on any red_flag.level=="emergency" from any screen, plays the spoken instruction
   (spoken_instruction_url or TTS), polls GET /api/session/{id}/alert every 2s and switches to the
   "Staff is coming" state on acknowledgement; Tele-MANAS card for self_harm. ⇢ MERGE
5. K5 Scan: drag-and-drop + file picker (webcam is P2), POST /api/ocr, MedCards with uncertain items
   shown amber "please check", lab card with abnormal values; K7 Done with the token.
6. Doctor D1: queue (GET /api/queue, 5s refresh) + SSE subscription to /api/alerts/stream: StaffAlertToast,
   chime (repeat every 10s until acknowledged), pinned Alert card with Acknowledge → Resolve, tab-title flash.
7. Doctor D2: header, Summary tab (facts row, editable SOCRATES, patient quotes, red flags, clinical
   observations), RecordTile grid, Timeline tab, sticky action bar: Download FHIR (+ "FHIR R4 ✓ valid"
   badge from /validate), Approve. ⇢ MERGE
8. P1: Documents tab (DocumentReview): original image beside the extracted table, amber uncertain fields,
   edit + Verify per row → PUT /api/documents/{id}; bbox overlays when present (P2).
9. P1: AYUSH mode on the kiosk (optional block) + AYUSH tab (physician-only items editable).
10. Polish: Design.md motion, empty/error/loading states, hidden Demo button (long-press top-right) loading
    Ravi Kumar or Lakshmi Devi, pixel-check at 1366×768 and 1536×864, phone sanity check. ⇢ MERGE
11. P2 if time: live interim transcript, print view, webcam capture, /styleguide.

After every ⇢ MERGE and at the end, print the 🧹 SAFE TO CLEAR line with the next step number.
```

## Step 3: checkpoint 1 · 11:45 (main repo folder)
```
Read .kiro/steering/*.md. Merge feat/backend and feat/frontend into main,
resolving conflicts in favour of the API contracts. Turn off VITE_USE_MOCKS. Run pytest and the
frontend build. Walk through with the kiosk and doctor dashboard in two browser windows: consent → Telugu → intake by
taps and by voice → scan a demo prescription → summary → doctor queue → patient page → FHIR download;
then say "severe chest pain and I cannot breathe properly" → overlay + spoken instruction on the kiosk,
toast + chime + alert card on the dashboard → Acknowledge → kiosk shows "Staff is coming".
Fix every contract mismatch you find. Commit, push, and confirm the Render deploy works at /api/health.
When done and pushed, print the 🧹 SAFE TO CLEAR line.
```

## Step 4: feature freeze + hardening · 1:15 (main repo folder)
```
Read .kiro/steering/*.md and docs/CHECKLIST.md. No new features. Harden for a live demo on bad Wi-Fi:
1. Every API call in the frontend has a timeout, a friendly error in the patient's language and a fallback
   (tap input if voice fails; template summary if the LLM fails).
2. /api/demo/load works for both patients and lands the doctor page in a perfect state.
3. Remove console errors, dead code and leftover mocks. Make sure no secret appears anywhere
   in the repo or in the built frontend bundle (search for key patterns).
4. Check every kiosk and doctor screen at 1366×768 and 1536×864 (primary), then 1024px and 390px (phone).
5. README: final architecture diagram, features, setup, env vars, judge demo instructions,
   AI tools used and how, and full Acknowledgements.
Commit in small pieces and push.
When done and pushed, print the 🧹 SAFE TO CLEAR line.
```

## Step 5: final check · 2:15 (main repo folder)
```
Final check only. Confirm the deployed URL works end to end with both demo patients and one live
voice intake. Report the final commit hash. Do not refactor anything.
When done and pushed, print the 🧹 SAFE TO CLEAR line.
```
Then: record a 90-second backup demo video, open the Render URL a few minutes before judging (the free tier sleeps when idle), submit the form by **2:40**.

---

## Teammates (no coding agent)
## Workstream T: teammates on the Samsung and the ASUS (no coding agent needed)
These jobs matter as much as the code, and they keep the Mac free for building.
- **Now:** get the Gemini API key from Google AI Studio and the ElevenLabs API key and voice ID. Send them to the Mac owner privately (never in a group chat or the repo). Ask a coordinator whether the paid ElevenLabs account is allowed.
- **By 10:30:** make 2 **fake** handwritten prescriptions on paper (realistic Indian format: doctor name, date, Rx, 3–4 medicines with OD/BD/TDS) and 1 fake printed lab report with 2 abnormal values. Photograph them for the demo.
- **ASUS:** clone the repo and `git pull` every 30 minutes, so it can take over if the Mac fails.
- **Every merge to main:** open the Render URL on a phone, run through the flow and write bugs in a shared note for the Mac owner.
- **Read the code as it lands.** Each teammate picks two files they can explain to judges (for example `redflags.py` and `fhir_builder.py`).
- **From 1:15:** build the PPT (Part 5), check the README acknowledgements, rehearse the demo script and record the backup video at 2:20.

---

## Chatterbox (installed during planning; optional)
**Chatterbox on the Mac (background job, not on the critical path):**
```bash
# in a separate terminal, outside the app's venv; Python 3.11
python3.11 -m venv ~/venvs/chatterbox && source ~/venvs/chatterbox/bin/activate
pip install chatterbox-tts        # large download (PyTorch): start it early, let it run in the background
brew install ffmpeg               # for WAV → MP3
```
Use `device="mps"` (Apple silicon) with the multilingual model and `language_id="hi"` / `"en"`. Generate the question audio once with `scripts/prerender_audio.py --provider chatterbox`, listen to 3 clips, and keep whichever voice (ElevenLabs or Chatterbox) sounds better. If the install fails or the Wi-Fi is slow, skip it: ElevenLabs or the browser covers voice. Mention in the PPT that Chatterbox output carries an imperceptible PerTh watermark.

---

# PART 5: PPT OUTLINE AND 2-MINUTE DEMO

**Slides (8 max):**
1. Title: MediKiosk, team name, CH-17
2. Problem: 2–5 minute OPD consults, patients arrive with jumbled paper prescriptions and unstructured histories, low literacy, many languages
3. Solution: voice + icon intake → instant red-flag triage → prescription OCR timeline → doctor-ready summary + FHIR
4. Live demo
5. Architecture: the mermaid diagram from the README (kiosk → FastAPI → Gemini / ElevenLabs → SQLite → doctor view / FHIR)
6. Safety and trust: deterministic red-flag layer before the AI, the doctor edits and approves, "not a diagnosis", DPDP-aligned consent and withdrawal, images kept only for the session, uncertain handwriting never guessed
7. Tech stack and how each AI tool was used (Claude CLI for planning docs, Kiro for all building, Gemini at runtime, ElevenLabs + Chatterbox for voice)
8. What's next: ABDM sandbox integration, more languages, an offline mode on hospital tablets

**Demo script (about 2.5 minutes, kiosk and doctor dashboard in two browser windows side by side):**
1. (10s) "Ravi garu walks into a government OPD. He speaks Telugu and can't read English." Tap **తెలుగు**: the card speaks its name.
2. (40s) Voice in Telugu: *"నాకు మూడు రోజులుగా కడుపు నొప్పి ఉంది"* ("stomach pain for three days"). The "✓ understood" chips show complaint and duration filled in one sentence. Tap the lower-right abdomen on the body map, pick 7 on the pain scale, then answer one adaptive follow-up ("vomiting or fever?").
3. (30s) Drop the handwritten prescription and lab report. Medicines appear, one dose flagged amber "unclear handwriting", and HbA1c 8.2% is flagged red against the range printed on the report.
4. (30s) Switch to the dashboard: Ravi has appeared in the queue. Open him: summary in English with his own Telugu words quoted. In Documents, correct the unclear dose beside the original image, add a clinical observation, approve, and download FHIR (badge: "FHIR R4 ✓ valid").
5. (30s) **The wow moment:** a second patient on the kiosk says *"I have severe chest pain and I cannot breathe properly."* The kiosk interrupts and speaks "Please stay here, staff are coming". At the same instant the dashboard chimes, the red alert card appears (Lakshmi Devi · OPD-042 · Kiosk 03), Acknowledge is pressed, and the kiosk switches to "Staff is coming".
6. (10s) "Every patient heard. Every history organized. Every second counts."
