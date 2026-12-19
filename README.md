# MediKiosk

An AI "digital OPD receptionist" website for Indian public hospitals (SHORE'27, problem CH-17).
While a patient waits, it interviews them by voice or icon taps in English, Hindi, Telugu or Tamil,
follows SOCRATES (plus an optional AYUSH mode), detects emergencies at any moment and alerts staff in real
time, reads photos of old prescriptions and reports into a dated timeline, and gives the doctor an editable,
approvable summary with a validated FHIR R4 export.

*Every patient heard. Every history organized. Every second counts.*

> Assists intake, not a medical diagnosis. The AI never diagnoses or suggests treatment; clinicians decide.
> Consent is "DPDP-aligned". ABHA is an "ABDM-ready mock". All patient data in the demo is fictional.

**Status:** scaffold. Routes return contract-shaped placeholder JSON; features are built step by step.

## Architecture

```mermaid
flowchart TD
  K["Kiosk SPA (React + TS)"] -->|intake, stt, tts, ocr| API
  D["Doctor dashboard SPA"] -->|queue, summary, fhir| API
  D <-->|SSE alerts| API
  subgraph R["One Render web service (Docker)"]
    API["FastAPI /api/* + static SPA"]
    API --> SVC["services: llm, redflags, socrates, ocr, fhir, voice"]
    API --> DB[("SQLite")]
  end
  SVC --> GEM["Google Gemini"]
  SVC --> EL["ElevenLabs STT/TTS"]
```

The API contract is in [docs/API.md](docs/API.md); design in [docs/Design.md](docs/Design.md).

## Setup and run

Requirements: Python 3.11, Node 20+.

```bash
cp .env.example .env            # fill in keys; .env is git-ignored

# backend
python3.11 -m venv backend/.venv && source backend/.venv/bin/activate
pip install -r backend/requirements.txt
cd backend && python -m pytest && uvicorn app.main:app --reload --port 8000

# frontend (second terminal; dev server proxies /api to :8000)
cd frontend && npm install && npm run dev
```

Production-like run: `cd frontend && npm run build`, then start uvicorn from `backend/`. FastAPI serves
`frontend/dist` at `/` with an SPA fallback. Docker: `docker build -t medikiosk . && docker run -p 10000:10000 --env-file .env medikiosk`.

## Environment variables

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Gemini (understanding, OCR vision); default `gemini-3.8-flash` |
| `GEMINI_FALLBACK_MODEL` | Gemini model tried when the primary fails; default `gemini-3.5-flash-lite` |
| `GROQ_API_KEY`, `GROQ_MODEL` | Optional LLM fallback |
| `ELEVENLABS_API_KEY`, `ELEVEN_VOICE_ID` | Voice (leave blank to use browser speech) |
| `ELEVEN_STT_MODEL`, `ELEVEN_TTS_MODEL` | ElevenLabs model IDs covering Telugu and Tamil; defaults `scribe_v3`, `eleven_v4_turbo` |
| `DEMO_MODE` | `true` enables the demo loader |

## Acknowledgements

Libraries: FastAPI, Uvicorn, Pydantic, pydantic-settings, python-multipart, httpx, pytest, fhir.resources,
google-genai, React, React Router, Vite, TypeScript, Tailwind CSS, PostCSS, Autoprefixer, lucide-react, motion.

APIs and models: Google Gemini, ElevenLabs (Scribe STT, TTS), optional Groq, browser Web Speech API.
Optional offline prompt audio: Chatterbox (never a runtime dependency).

Fonts: Inter, Noto Sans Devanagari, Noto Sans Telugu, Noto Sans Tamil, Noto Serif (Google Fonts, OFL).

Standards: HL7 FHIR R4, LOINC, SOCRATES pain history, AYUSH Dashavidha Pariksha, ABDM/ABHA (mock only).

Design inspiration: the reference screenshots in `docs/design-references/` (see REFERENCES.md there).
Planning docs were written with Claude CLI; the code is built with Kiro.
