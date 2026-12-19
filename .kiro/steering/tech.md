# Tech — MediKiosk (fixed stack; do not switch frameworks)

## Backend
- **Python 3.11, FastAPI, Pydantic v2, SQLite** (sqlmodel or sqlite3), **httpx**, **pytest**, **fhir.resources** (R4 validation).
- **LLM:** Google **Gemini** via the `google-genai` SDK (env `GEMINI_API_KEY`, `GEMINI_MODEL`); optional **Groq** fallback (`GROQ_API_KEY`, `GROQ_MODEL`). Every LLM call goes through `backend/app/services/llm.py`: validated Pydantic output, JSON mode, 20s timeout, 1 retry, then **deterministic fallback**. No other file calls an LLM directly.
- **Voice:** provider interface `services/voice/` with `ElevenLabsProvider` (Scribe STT + TTS) and `NoneProvider` (browser SpeechRecognition/speechSynthesis). Env `ELEVENLABS_API_KEY`, `ELEVEN_VOICE_ID`, `ELEVEN_STT_MODEL`, `ELEVEN_TTS_MODEL` — check current ElevenLabs docs and pick STT/TTS models that list **Telugu and Tamil**. The interface makes a future Bhashini provider a drop-in.
- **Chatterbox** (Hindi/English) pre-renders fixed prompts via `scripts/prerender_audio.py`; it is **never a runtime dependency**.
- **Real-time:** Server-Sent Events from FastAPI (no extra service).

## Frontend
- **React + TypeScript + Vite + Tailwind + lucide-react + motion.**
- Fonts: **Inter** (not SF Pro — licence), **Noto Sans Devanagari / Telugu / Tamil**, **Noto Serif**.

## Deployment
- **ONE Render web service** from a **multi-stage Dockerfile**: `node:20` builds the SPA → `python:3.11-slim` serves FastAPI + static files. **Same origin, no CORS.** Health check `GET /api/health`.

## Working rules
- **Read `docs/API.md` before touching any endpoint** — it is the binding contract between the backend and frontend terminals.
- **Never hardcode secrets** — all keys come from env vars; `.env` is git-ignored; `.env.example` holds placeholders only.
- **Commit small and often** with meaningful messages; keep functions small with docstrings; TS strict.
