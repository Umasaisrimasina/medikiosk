# PROBLEM.md — CH-17 MediKiosk

> Source of truth for *what* we are building and *why*. Scope/stack live in `.kiro/steering/project.md`
> (full PROJECT_CONTEXT). UI lives in `docs/Design.md`. This file is the problem framing + the
> requirements traceability matrix the judges will check us against.

## 1. CH-17 problem statement (verbatim intent)
**MediKiosk: Multilingual Conversational Clinical Intake & Medical OCR Platform.**
Public-hospital OPDs give each patient a 2–5 minute consult, yet patients arrive with disordered paper
prescriptions and unstructured symptom histories (including Ayurvedic *Dashavidha Pariksha*). Build a
self-service **multimodal intake platform** that produces a physician-ready structured summary **before**
the consultation. Suggested stack: AI4Bharat/Bhashini ASR+TTS, clinical LLM ontology, handwritten medical
OCR, HL7 FHIR R4, ABDM.

## 2. The four required deliverables
- **D1 — Dual-mode intake engine:** voice **+** icon-touch conversational history following **SOCRATES**
  and **AYUSH Dashavidha Pariksha**.
- **D2 — Real-time red-flag triage:** detects acute **chest pain, dyspnea, stroke** indicators at any moment
  and **alerts staff**.
- **D3 — Medical document OCR pipeline:** prescriptions, labs, diagnoses → **chronological timeline** with
  **abnormal-value flags**.
- **D4 — Physician-editable clinical summary** integrated with **DPDP-compliant consent** and
  **HL7 FHIR / ABHA** export.

## 3. Evaluation focus (what judges score on)
Noisy-OPD **Indian-accent ASR accuracy** · **handwritten Rx extraction** quality · **low-literacy UX** ·
**FHIR conformance**. Judging weights: problem understanding + innovation **25**, technical implementation
**30**, working demo + completeness **25**, presentation + Q&A **20**.

## 4. Personas
- **Lakshmi / Ravi — patient:** older, low-literacy, speaks Telugu/Hindi/Tamil, may code-mix, anxious, in a
  queue. Needs: big targets, icons, audio, one question per screen, their own language first.
- **OPD staff / nurse:** watches the dashboard, must be alerted to emergencies instantly and acknowledge them.
- **Doctor:** 2–5 min per patient; needs a scannable English summary with the patient's own words quoted,
  editable, with documents and a FHIR export — trusts it only if the AI never guesses and they can correct it.

## 5. In scope (today)
All P0 in `docs/FEATURES.md`: consent + withdraw, 4-language voice+icon SOCRATES intake, slot-filling,
rules+LLM red-flag triage, kiosk emergency overlay + spoken instruction, real-time SSE staff alert +
acknowledge, Gemini-vision OCR with uncertainty, dated timeline with abnormal flags, doctor queue + editable
summary + approve, validated FHIR R4 export, two demo patients, deployed on Render.

## 6. Out of scope / honestly labelled
- **No diagnosis or treatment advice.** The AI assists intake only; clinicians decide. Shown on every screen.
- **ABHA / ABDM = labelled mock.** We emit a structurally ABDM-ready FHIR bundle with an ABHA identifier
  marked "ABDM-ready mock"; we do **not** connect to the live ABDM sandbox.
- **DPDP-*aligned*, not certified.** Consent + retention + withdrawal are implemented; we never claim full
  legal compliance from a checkbox.
- **Bhashini** is not wired today; voice goes through an **ElevenLabs** provider behind an interface so a
  Bhashini provider is a drop-in later (the interface genuinely exists).
- Real patient data is never used — only fake/synthetic documents and recordings.

## 7. Success criteria mapped to judging
| Judging axis (pts) | We win it by |
|---|---|
| Problem understanding + innovation (25) | Deterministic red-flag layer *before* the LLM; slot-filling across code-mixed speech; AYUSH + SOCRATES; honest scope labels |
| Technical implementation (30) | Rules+LLM triage, validated FHIR R4 (`fhir.resources`), SSE alerts, provider-interface voice, strict no-guess OCR schema, pytest suite, eval scripts (WER + OCR P/R) |
| Working demo + completeness (25) | Both demo patients end-to-end on the live Render URL; the chest-pain "wow" moment; FHIR download with a green valid badge |
| Presentation + Q&A (20) | `docs/DEMO.md` script + 10 prepped answers; every teammate can explain two files |

## 8. Requirements traceability matrix (CH-17 → feature → endpoint → screen → proof)
Started from `context/REQUIREMENTS_COVERAGE.md`, checked against the official statement in `docs/source/`.

| # | CH-17 requirement | Feature | Endpoint(s) | Screen(s) | Proof for judges |
|---|---|---|---|---|---|
| D1 | Dual-mode **voice + icon-touch** history engine | P0-3, P0-4, P0-5 | /api/stt, /api/tts, /api/intake/next | K2, K3, K4 | Hindi voice intake, then the same by taps |
| D1a | Follows **SOCRATES** probing | P0-3 | /api/intake/next | K4 (BodyMap=Site, PainScale=Severity) | Summary shows all 8 SOCRATES fields |
| D1b | **AYUSH Dashavidha Pariksha** | P1-3 | /api/intake/next, /api/summary | K4 AYUSH block, D2 AYUSH tab | AYUSH tab on the doctor page |
| D2 | **Real-time red-flag triage** (chest pain, dyspnea, stroke) | P0-6 | /api/triage (inside every answer) | K6 overlay | "seene mein dard" fires instantly; pytest phrase table |
| D2a | **Alerting staff** in real time | P0-7, P0-8 | /api/alerts/stream, /api/alerts/{id}/ack, /api/queue | K6, D1 alert card | Chest-pain sentence → toast+chime+card → Acknowledge → "Staff is coming" |
| D3 | **Medical document OCR** (Rx, labs, diagnoses) | P0-9, P1-1 | /api/ocr, /api/documents/{id} | K5, D2 Documents | Correct an amber "unclear" dose live |
| D3a | **Chronological timeline** + abnormal flags | P0-10 | /api/timeline | D2 Timeline | Abnormal labs in red with ↑/↓ |
| D4 | **Physician-editable summary** | P0-11 | /api/summary (POST/PUT) | D2 Summary | Edit a line, approve |
| D4a | **DPDP-compliant consent** | P0-1 | /api/consent, DELETE /api/session/{id} | K0 | Withdraw button deletes the session |
| D4b | **HL7 FHIR R4 export** | P0-12 | /api/fhir/{id} | D2 Download FHIR | Download a validated bundle live |
| D4c | **ABHA** export | P0-12 | /api/fhir/{id} | D2 header | Honest "ABDM-ready mock" label |
| E1 | Eval: noisy-OPD Indian-accent **ASR** | P0-4, P1-6, P1-7 | /api/stt | K3 | `scripts/eval_asr.py` WER table in EVAL_RESULTS.md |
| E2 | Eval: handwritten **Rx extraction** | P0-9, P1-7 | /api/ocr | K5 | `scripts/eval_ocr.py` field precision/recall |
| E3 | Eval: **low-literacy UX** | P0-2/3, P1-8 | — | all kiosk screens | Demo without reading anything |
| E4 | Eval: **FHIR conformance** | P0-12 | /api/fhir/{id}/validate | D2 badge | "FHIR R4 ✓ valid" chip + pytest |
| R | Rulebook: hosted, repo, README, PPT, no secrets, acknowledgements | P0-14 | /api/health | — | `docs/CHECKLIST.md` |

## 9. Gaps / watch-items flagged against the official statement
- **ABDM/ABHA** in the statement is a full deliverable; we ship a **labelled mock** (time + sandbox access).
  Called out honestly on screen and in the README — do not overclaim in Q&A. *(known, accepted)*
- **Bhashini/AI4Bharat** is the *suggested* stack; we use ElevenLabs behind a provider interface. Have the
  "why ElevenLabs today, Bhashini is a drop-in" answer ready (DECISIONS.md ADR-3). *(known, accepted)*
- **"Clinical LLM ontology":** we map to **LOINC/SNOMED only where confident** in FHIR; no full ontology.
  Frame as a deliberate safety choice, not a gap. *(design choice)*
- **Telugu/Tamil red-flag + UI strings** must be checked by native speakers before judging — until then they
  are a correctness risk for the ASR/triage eval. *(open — teammate task)*
- No gap found in D1/D2/D3/D4 core deliverables; all map to P0 features above.
