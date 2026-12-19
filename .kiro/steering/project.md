# MediKiosk: Project Context
Who does what: **Claude CLI wrote these planning docs. Kiro builds everything** (backend and frontend).
Terminal hygiene: whenever all work so far is committed and nothing in the conversation is still needed,
print a line: `🧹 SAFE TO CLEAR THIS TERMINAL — all progress is committed. Next: <next step>`.
Priorities: docs/FEATURES.md lists every feature as P0 (must), P1 (should) or P2 (nice). Build all P0
end to end before any P1; build P2 only if time remains.

## What we are building
An AI "digital OPD receptionist" website for Indian public hospitals. While the patient waits, it
interviews them by voice or icon taps in **English, Hindi, Telugu or Tamil**, follows SOCRATES (plus an
optional AYUSH mode), detects emergencies at any moment and alerts staff on another screen in real time,
reads photos of old prescriptions and reports into a dated timeline with abnormal values flagged, and
gives the doctor an editable, approvable summary with a validated FHIR R4 export, all before the
2–5 minute consultation. The AI never diagnoses or suggests treatment; clinicians decide.
Tagline: *Every patient heard. Every history organized. Every second counts.*

Hackathon: SHORE'27, problem CH-17. Hard deadline 2:50 PM. A working, deployed, demoable product beats
extra features. Judging: problem understanding and innovation 25, technical implementation 30, working
demo and completeness 25, presentation and Q&A 20.

## Non-negotiable rules (from the event rulebook)
- Commit small and often with meaningful messages. Never dump a huge generated codebase in one commit;
  organisers review large early additions for pre-built work.
- NO secrets in code or in the repo. All keys come from environment variables. `.env` is git-ignored;
  keep a `.env.example` with placeholder values only.
- The app must be deployed on Render (free tier) at a public URL.
- Acknowledge every third-party library, API, model and design inspiration in README.md.
- Use only FAKE patient data and synthetic documents. Never real patient documents.
- Every team member must be able to explain the code: keep it simple and readable, with docstrings.
- Show "Assists intake — not a medical diagnosis." on kiosk and doctor screens.
- Never overclaim: say "DPDP-aligned consent" (a checkbox alone is not full compliance) and label ABHA as
  "ABDM-ready mock". Only claim features that actually work.

## Stack (fixed; do not switch frameworks)
- Backend: Python 3.11, FastAPI, Pydantic v2, SQLite (sqlmodel or sqlite3), httpx, pytest,
  fhir.resources (R4 validation).
- LLM: Google Gemini via the `google-genai` SDK (env GEMINI_API_KEY, GEMINI_MODEL); optional Groq fallback
  (GROQ_API_KEY, GROQ_MODEL). All LLM calls go through `backend/app/services/llm.py`: validated Pydantic
  output, JSON mode, 20s timeout, 1 retry, then deterministic fallback.
- Voice: a provider interface `backend/app/services/voice/` with `ElevenLabsProvider` (STT = Scribe,
  TTS) and a `NoneProvider` (frontend then uses the browser's SpeechRecognition/speechSynthesis).
  Env: ELEVENLABS_API_KEY, ELEVEN_VOICE_ID, ELEVEN_STT_MODEL, ELEVEN_TTS_MODEL. **Check the current
  ElevenLabs docs for model IDs and pick STT and TTS models that list Telugu and Tamil.** The interface
  makes a future Bhashini provider a drop-in; say this only because the interface really exists.
- Offline audio: Chatterbox (Hindi/English only) or ElevenLabs pre-renders fixed prompts via
  scripts/prerender_audio.py. Chatterbox is never a runtime dependency.
- Frontend: React + TypeScript + Vite + Tailwind + lucide-react + motion. Fonts: Inter,
  Noto Sans Devanagari, Noto Sans Telugu, Noto Sans Tamil, Noto Serif.
- Real-time: Server-Sent Events from FastAPI (no extra service).
- Deployment: ONE Render web service from a multi-stage Dockerfile (node builds the frontend → python
  serves FastAPI + static files). Same origin, no CORS. Health check GET /api/health.

## Repo layout
medikiosk/
  backend/app/
    main.py  config.py  db.py  models.py
    routers/  session.py consent.py intake.py triage.py ocr.py documents.py timeline.py
              summary.py fhir.py queue.py alerts.py voice.py demo.py
    services/ llm.py socrates.py followups.py redflags.py ocr_service.py fhir_builder.py
              lab_ranges.py alerts_bus.py voice/{base.py,elevenlabs.py,none.py}
    data/     questions.json      # question bank: text in en, hi, te, ta
              redflag_lexicon.json # emergency phrases per language
              demo_patients.json
              eval/asr/  eval/ocr/  # team-recorded clips and fake documents + ground truth
    storage/  (git-ignored) uploaded document images, deleted with the session
  backend/tests/
  frontend/src/
    api/client.ts  i18n/strings.ts  styles/tokens.css  voice/voice.ts
    pages/  Welcome.tsx Language.tsx Home.tsx Voice.tsx Kiosk.tsx Scan.tsx Done.tsx
            DoctorQueue.tsx DoctorPatient.tsx Styleguide.tsx
    components/ui/   design-system components (docs/Design.md §4)
    components/      BodyMap PainScale IconGrid MicButton RedFlagOverlay Timeline SummaryEditor
                     DocumentReview ProgressBar Disclaimer StaffAlertToast
  frontend/public/audio/   # pre-rendered prompts: {prompt_id}_{lang}.mp3
  scripts/  prerender_audio.py  eval_asr.py  eval_ocr.py
  Dockerfile  render.yaml  .env.example  README.md

## Languages
Codes: `en`, `hi`, `te`, `ta`. Every patient-facing string and question exists in all four
(Kiro writes them; mark Telugu/Tamil strings for a native-speaker teammate to check).
The kiosk speaks and listens in the chosen language; patients may code-mix ("Naaku two days nunchi
severe headache undi"): the LLM extraction must handle mixed language. Doctor-facing text is English,
with the patient's original-language answers shown as quotes.

## API contracts (binding; frontend and backend follow these exactly)
POST /api/session                 {kiosk_id?} -> {session_id, token:"OPD-042", created_at}
POST /api/consent                 {session_id, accepted, lang} -> {ok, consent_id, timestamp}
DELETE /api/session/{id}          -> withdrawal: deletes all data and images for the session
POST /api/intake/next
  req  {session_id, lang:"en"|"hi"|"te"|"ta", question_id?, answer_text?, answer_value?,
        input_mode:"voice"|"tap"|"text"}
  resp {question_id, field, question_text, question_audio_url|null, is_followup:bool,
        input_type:"choice"|"multi_choice"|"body_map"|"pain_scale"|"free_text"|"yes_no"|"number",
        options?:[{value,label,icon}], filled_fields:[str], progress:0..1, done:bool,
        red_flag?:TriageResult}
  Every answer goes through triage first. Free-text/voice answers are slot-filled: one answer can fill
  several fields ("stomach pain for three days" → complaint + site + onset), and those questions are skipped.
POST /api/triage                  {text, lang} -> TriageResult
  TriageResult = {red_flag:bool, level:"emergency"|"urgent"|"none",
                  reasons:[{code,label_en,label_local,matched}], source:"rules"|"llm"|"rules+llm",
                  spoken_instruction_url|null}
POST /api/ocr  (multipart: session_id, file)
  -> {doc_id, doc_type:"prescription"|"lab_report"|"diagnosis"|"discharge_summary"|"medicine_record"|"other",
      doc_date|null, prescriber|null, image_url,
      medications:[{name,dose,frequency,duration,route,confidence,uncertain,alternatives:[str],bbox|null}],
      labs:[{test,value,unit,ref_range,ref_range_source:"report"|"fallback"|"none",
             abnormal:"high"|"low"|"normal"|"unknown",confidence,uncertain,bbox|null}],
      diagnoses:[{text,confidence,uncertain,bbox|null}], warnings:[str]}
  Rules: unreadable → value null + uncertain:true (NEVER guess a medicine name or dose);
  abnormal uses the range printed on the report first, the fallback table only when none is printed;
  bbox = [ymin,xmin,ymax,xmax] normalised 0–1000 when the model can provide it, else null.
GET  /api/documents/{doc_id}/image -> the original image (session-scoped)
PUT  /api/documents/{doc_id}      {corrections:[{path, old, new}]} -> saved; each correction is logged
                                   with timestamp (audit) and the item marked verified
GET  /api/timeline/{session_id}   -> {events:[{date,type:"medication"|"lab"|"diagnosis"|"visit"|"intake",
                                       title,detail,abnormal:bool,uncertain:bool,source_doc_id}]}
POST /api/summary/{session_id}    -> Summary (generate)
PUT  /api/summary/{session_id}    Summary -> saves doctor edits; status "approved" when approved
  Summary = {patient:{name|null,age,sex,language,token}, chief_complaint, duration,
             hpi_socrates:{site,onset,character,radiation,associations,time_course,
                           exacerbating_relieving,severity},
             red_flags:[...], current_medications:[{...,verified:bool}], allergies:[], past_history:[],
             abnormal_reports:[], ayush:{vaya, pramana:{height_cm,weight_kg,bmi}, ahara_shakti,
             vyayama_shakti, satmya, prakriti_indicative,
             for_physician:["sara","samhanana","sattva","vikriti"]},
             clinical_observations:str, narrative_en, patient_quotes:[{lang,text}],
             review_status:"pending_physician"|"approved", generated_at, disclaimer}
GET  /api/fhir/{session_id}       -> FHIR R4 Bundle (type "collection")
GET  /api/fhir/{session_id}/validate -> {valid:bool, errors:[str]}  (fhir.resources R4 models)
GET  /api/alerts/stream           -> SSE events: {type:"alert", alert_id, session_id, level, name, token,
                                     kiosk_id, reasons[], status, created_at} and {type:"alert_update", ...}
POST /api/alerts/{alert_id}/ack   {staff_name?} -> status "acknowledged" (kiosk sees it via polling
                                     GET /api/session/{id}/alert or SSE and shows "Staff is coming")
POST /api/alerts/{alert_id}/resolve -> status "resolved"
GET  /api/queue                   -> [{session_id,name,age,token,language,chief_complaint,red_flag_level,
                                       review_status,created_at}] sorted emergency → urgent → oldest
POST /api/stt  (multipart: file, lang) -> {text, language_detected, provider:"elevenlabs"|"none"}
POST /api/tts  {text, lang}       -> audio/mpeg (503 if no provider → frontend uses browser TTS)
POST /api/demo/load?patient=routine|emergency -> {session_id}
GET  /api/health                  -> {ok:true, llm:bool, voice:bool}

## Intake flow
consent → language (4 big cards, each spoken aloud) → name, age, sex → chief complaint (voice/free text +
icon grid: fever, headache, vomiting, breathing difficulty, chest pain, leg pain, cough, injury, cold,
stomach pain, dizziness, other) → SOCRATES backbone: Site (body map) → Onset → Character → Radiation →
Associated symptoms → Timing → Exacerbating/relieving → Severity (0–10) → **adaptive follow-ups** →
allergies → current medicines ("Scan prescription") → past conditions → optional AYUSH mode → done.
- questions.json holds the backbone: id, field, text_{en,hi,te,ta}, input_type, options, applies_if.
  Backbone questions come from the file (reliable, pre-rendered audio); their order never changes.
- services/followups.py: after the backbone, the LLM may ask **at most 2** follow-up questions tailored to
  the answers (e.g. abdominal pain → "Any vomiting or fever?"), in the patient's language, spoken by live TTS.
  Output schema forces a single question (no diagnosis, no advice; a validator rejects anything else).
- The LLM is used for: slot-filling extraction, follow-ups, triage double-check, summary, OCR. If it fails,
  the flow continues on the backbone and taps.

## Emergency detection (works at every step, never waits for the summary)
1. Rules first: data/redflag_lexicon.json, matched case-insensitively after normalisation (lowercase,
   strip punctuation, Unicode NFC), per language plus English terms for code-mixed speech:
   - chest_pain: chest pain, severe chest pain · seene mein dard, chhati mein dard, सीने में दर्द, छाती में दर्द ·
     ఛాతీ నొప్పి, chaathi noppi · நெஞ்சு வலி, nenju vali
   - breathlessness: can't breathe, breathing difficulty, breathing problem, short of breath · saans nahi aa
     rahi, saans phool, सांस नहीं, सांस फूल · ఊపిరి ఆడటం లేదు, oopiri aadatledu, శ్వాస కష్టం · மூச்சு திணறல், moochu thinaral
   - stroke_fast: face drooping, arm weakness, slurred speech · chehra tedha, haath kamzor, bolne mein dikkat,
     चेहरा टेढ़ा, हाथ कमजोर · మూతి వంకర, చేయి బలహీనం · முகம் கோணல், கை பலவீனம்
   - unconscious: unconscious, fainted · behosh, बेहोश · స్పృహ తప్పింది · மயக்கம்
   - heavy_bleeding: bleeding heavily · khoon beh raha, खून बह · రక్తస్రావం · இரத்தப்போக்கு
   - seizure: seizure, fits · daura, mirgi, दौरा · ఫిట్స్, మూర్ఛ · வலிப்பு
   - self_harm: suicide, want to die · marna chahta, आत्महत्या · ఆత్మహత్య · தற்கொலை → also show Tele-MANAS 14416
   (Telugu/Tamil terms must be checked by a native-speaker teammate.)
2. Then the LLM double-check (catches phrasings the lexicon misses; can add reasons, never remove rule hits).
3. Severity 9–10 with chest/abdomen/head pain → "urgent".
4. On emergency: the kiosk interrupts with the full-screen overlay AND **speaks** the instruction in the
   patient's language ("Please stay here. Staff have been alerted and are coming to help you."; pre-rendered
   per language); an alert is created and pushed over SSE to the staff/doctor dashboard (toast + chime +
   alert card: patient, token, kiosk, reported symptoms, priority, status "Awaiting staff acknowledgement");
   staff press Acknowledge on the dashboard → the kiosk shows "Staff is coming"; then Resolve.

## Document OCR and review
Patients upload or photograph handwritten prescriptions, blood reports, diagnoses, discharge summaries or
medicine records. Gemini vision extracts per the /api/ocr schema with per-field confidence. Results merge into
the timeline by document date. The doctor's Documents view shows the **original image beside the extracted
data**, highlights uncertain fields (amber; boxes drawn on the image when bbox exists), and lets the doctor
correct and verify each item (logged).

## AYUSH Dashavidha Pariksha (optional mode, self-reportable parts only)
Patient questions: appetite (Ahara Shakti), digestion problems, how easily tired / physical activity capacity
(Vyayama Shakti), food habits and tolerances (Satmya), age (Vaya), height/weight → BMI (Pramana), 4–5 simple
Prakriti questions → "indicative tendency, to be confirmed by physician". Sara, Samhanana, Sattva, Vikriti
are marked "for physician examination" and editable by the practitioner on the doctor page.

## FHIR R4 Bundle contents
Patient (ABHA identifier = labelled mock), Encounter, Condition (chief complaint, verificationStatus
"provisional"), Observation (pain severity LOINC 72514-3; one per lab value; clinical observations note),
MedicationStatement (per medicine, with verification status), AllergyIntolerance, Flag (red flags), Consent,
DocumentReference (per scanned document, metadata only). LOINC/SNOMED codes only where confident.
Validated with fhir.resources before download.

## Privacy (DPDP-aligned)
Consent screen before collection: purpose, data collected, who sees it, retention (24h in the demo), withdraw.
Document images are kept only for the session's retention period (so the doctor can review them), served only
to that session's doctor view, and deleted on withdrawal or expiry. Never log transcripts at INFO level.

## Demo patients (fictional, in data/demo_patients.json)
- routine: **Ravi Kumar, 52 M, Telugu**, token OPD-041, abdominal pain lower right for 3 days, 7/10, nausea +
  fever, history diabetes + hypertension, prescription scan: Metformin 500 mg (one dose marked uncertain),
  lab report: HbA1c 8.2% (high vs printed range), Hemoglobin 10.2 g/dL (low).
- emergency: **Lakshmi Devi, 61 F, Hindi**, token OPD-042, kiosk 03: "severe chest pain and I cannot breathe
  properly" → emergency alert.

## UI rules (full spec: docs/Design.md, which wins over anything here)
A WEBSITE, laptop-first (1280–1536px primary), responsive down to phone. Reference screenshots are phone
mockups: copy their style, use Design.md's laptop layouts. Kiosk: big targets (min 56px, 64px primary),
icons on every option, one question per screen, stepper, mic always available, auto-play audio with replay.
Doctor view: queue, real-time alert toast + alert card with Acknowledge, editable summary, Documents review
(image beside extraction), timeline, AYUSH tab, clinical observations, record tiles, Approve, FHIR, Print.

## Voice quality for a noisy OPD
getUserMedia with {echoCancellation, noiseSuppression, autoGainControl: true}; push-to-talk (space bar);
live interim text from the browser recogniser while recording where available, replaced by the final
Scribe transcript; the patient confirms the recognised symptoms; icon fallback if recognition fails twice.

## Definition of done for any feature
Works on the deployed Render URL, has a demo path, handles API failure gracefully (message + fallback),
committed with a clear message.
