# DECISIONS.md — Architecture Decision Records (MediKiosk)

Each ADR: Context · Decision · Alternatives · Consequences. Kept short on purpose.

## ADR-1 — Claude CLI plans, Kiro builds
- **Context:** One Mac, hard 2:50 PM deadline, two AI coding tools available.
- **Decision:** Claude CLI writes all planning docs + steering + local env; Kiro CLI builds the entire app (backend + frontend) from those docs.
- **Alternatives:** One agent does planning + building (context bloat, slower); hand-coding (too slow).
- **Consequences:** Clean separation; Kiro re-reads concise docs each task; docs must stay the single source of truth.

## ADR-2 — FastAPI + SQLite + Render (one Docker service), not Next.js + Supabase + Vercel
- **Context:** Need FHIR R4 validation, audio/eval scripts, OCR, and a deployed URL fast and cheap.
- **Decision:** Python FastAPI + SQLite, served with a static React SPA from **one** multi-stage Docker image on Render free tier.
- **Alternatives:** Next.js + Supabase + Vercel (JS FHIR libs weaker; splits services; more moving parts).
- **Consequences:** `fhir.resources` and the Python audio/eval scripts fit natively; one service, same origin, no CORS; free-tier cold starts must be warmed before judging.

## ADR-3 — ElevenLabs over Bhashini today, behind a provider interface
- **Context:** Suggested stack is AI4Bharat/Bhashini, but we have a working ElevenLabs account and little time.
- **Decision:** Use ElevenLabs (Scribe STT + TTS) today via `services/voice/` interface; `NoneProvider` falls back to the browser. Bhashini becomes a drop-in provider later.
- **Alternatives:** Integrate Bhashini now (auth/latency/unknowns on a deadline).
- **Consequences:** Fast, reliable voice; the interface genuinely exists so the "Bhashini is a drop-in" claim is honest; we must pick ElevenLabs models that list Telugu + Tamil.

## ADR-4 — Four languages: en, hi, te, ta
- **Context:** Public-hospital OPD serves many languages; judging rewards low-literacy multilingual UX.
- **Decision:** Ship English, Hindi, Telugu, Tamil for all patient-facing strings, questions and red-flag lexicon.
- **Alternatives:** Hindi + English only (narrower reach); more languages (unvetted, risky).
- **Consequences:** Broad demo appeal; **Telugu/Tamil strings must be checked by native-speaker teammates** before judging or they are a triage/ASR correctness risk.

## ADR-5 — Rules-based red flags BEFORE the LLM
- **Context:** Emergency triage (chest pain, dyspnea, stroke) is safety-critical and must not depend on the network.
- **Decision:** Deterministic multilingual lexicon runs first (instant, offline); the LLM double-check may **add** reasons but **never remove** a rule hit.
- **Alternatives:** LLM-only triage (misses on timeout/latency, non-deterministic).
- **Consequences:** We never miss a listed emergency even if the LLM is down; defensible safety story for judges; lexicon coverage must be maintained per language.

## ADR-6 — Document images kept only for the session
- **Context:** DPDP alignment + the doctor must review the original image beside the extraction.
- **Decision:** Store uploaded images in session-scoped `backend/storage/` (git-ignored), served only to that session's doctor view, deleted on withdrawal or expiry (24h demo).
- **Alternatives:** Persist images long-term (privacy risk); discard immediately (doctor can't verify).
- **Consequences:** Doctor can verify handwriting; retention/withdrawal is real; we say "DPDP-aligned", never "compliant".

## ADR-7 — Gemini free tier at runtime
- **Context:** Need a capable multimodal LLM (slot-filling, triage check, follow-ups, OCR vision, narrative) at zero cost.
- **Decision:** Google Gemini via `google-genai` on the free tier; optional Groq fallback; all calls through `services/llm.py`.
- **Alternatives:** Paid APIs (cost); self-hosted (too heavy for the window).
- **Consequences:** No spend; subject to rate limits, so every feature has a deterministic fallback and the flow never blocks on the LLM.

## ADR-8 — Static 4-language SOCRATES bank + LLM slot-filling + ≤2 follow-ups
- **Context:** Want reliable, pre-renderable questions but also adaptivity and code-mixed understanding.
- **Decision:** Fixed backbone in `questions.json` (stable order, pre-rendered audio); the LLM slot-fills multiple fields from one answer and asks at most 2 tailored follow-ups (validator rejects advice/diagnosis).
- **Alternatives:** Fully LLM-driven dialogue (unpredictable, un-cacheable); static-only (not adaptive).
- **Consequences:** Predictable demo + real adaptivity; follow-ups are capped and safety-validated.

## ADR-9 — ElevenLabs live voice + browser fallback
- **Context:** Noisy OPD, flaky Wi-Fi, free-tier limits.
- **Decision:** Live STT/TTS via ElevenLabs; when unavailable, the frontend uses `SpeechRecognition`/`speechSynthesis` with the right locale.
- **Alternatives:** Voice-only with no fallback (breaks on bad Wi-Fi).
- **Consequences:** Voice degrades gracefully instead of failing; icon/tap flow is always available as a third fallback.

## ADR-10 — Chatterbox for free pre-rendered prompts (never a runtime dependency)
- **Context:** Want zero-delay spoken prompts without per-request TTS cost.
- **Decision:** Pre-render fixed prompts once with Chatterbox (en/hi) or ElevenLabs via `scripts/prerender_audio.py` → static MP3s; Chatterbox is a build-time tool only.
- **Alternatives:** Always call TTS live (latency + cost); ship no audio (hurts low-literacy UX).
- **Consequences:** Instant prompt playback; Chatterbox output carries an imperceptible PerTh watermark (disclosed in the PPT); install failure is harmless (ElevenLabs/browser cover it).

## ADR-11 — SQLite as the datastore
- **Context:** Single Render instance, small demo dataset, need zero setup.
- **Decision:** SQLite (sqlmodel/sqlite3) for sessions, answers, documents, corrections, summaries, consents, alerts.
- **Alternatives:** Postgres/Supabase (extra service, more config).
- **Consequences:** No external DB to provision; fits one container; not multi-instance (acceptable for the demo; alerts bus is in-memory too).

## ADR-12 — ABDM / ABHA as a labelled mock
- **Context:** ABHA export is in the statement, but live ABDM sandbox access isn't feasible today.
- **Decision:** Emit a structurally ABDM-ready FHIR bundle with an ABHA identifier clearly labelled "ABDM-ready mock"; no live ABDM calls.
- **Alternatives:** Attempt live ABDM (auth/time risk); omit ABHA (misses a deliverable).
- **Consequences:** Honest coverage of the deliverable; must not overclaim in Q&A; real integration is "what's next".

## ADR-13 — fhir.resources R4 validation
- **Context:** FHIR conformance is an explicit evaluation axis.
- **Decision:** Build bundles with `fhir.resources` R4 models and validate before `/api/fhir/{id}` returns; `/validate` reports `{valid, errors[]}`; tests fail loudly on invalid output.
- **Alternatives:** Hand-built JSON (likely non-conformant); external validators (network dependency).
- **Consequences:** Demonstrable conformance ("FHIR R4 ✓ valid" badge + pytest); LOINC/SNOMED codes only where confident.

## ADR-14 — Laptop-first website
- **Context:** Kiosk + doctor dashboard are shown on laptops (1280–1536px); references are phone mockups.
- **Decision:** Build laptop-first per Design.md §3/§5 layouts; phone is a secondary responsive target.
- **Alternatives:** Phone-first (wrong primary surface); native app (out of scope, not deployable as a URL).
- **Consequences:** Matches the judging setup (two browser windows side by side); phone still works but is not the focus.

## ADR-15 — Inter instead of SF Pro
- **Context:** The reference brand uses SF Pro Display, whose licence is limited to Apple platforms.
- **Decision:** Use **Inter** (closest open font) plus Noto Sans Devanagari/Telugu/Tamil + Noto Serif; the stack still renders SF on Apple devices.
- **Alternatives:** SF Pro (licence violation on the web); other fonts (less close).
- **Consequences:** Licence-clean on a public URL; near-identical look; one small, defensible brand deviation.

## ADR-16 — Our own brand, inspired by a credited Dribbble shot
- **Context:** Visual direction borrows from the "AI Health App / Connectome" Dribbble shot by uxshahid.
- **Decision:** Reuse only the **style** (warm gradients, white cards, orb, timeline); build our own **MediKiosk** wordmark + mark; never use the name "Connectome", its logo or its screenshots. Credit the shot in README → Acknowledgements.
- **Alternatives:** Copy the brand (IP/ethics problem); unrelated design (loses the polished look).
- **Consequences:** Distinct, original brand with an honest acknowledgement; no IP issue on a public submission.

## ADR-17 — Model IDs: gemini-3.8-flash, scribe_v3, eleven_v4_turbo
- **Context:** The scaffold defaulted to `gemini-2.5-flash`, `scribe_v1` and `eleven_multilingual_v2`. The ElevenLabs model docs list 29 languages for Multilingual v2, including Tamil but **not Telugu**, so Telugu prompts would not be spoken by live TTS.
- **Decision:** `GEMINI_MODEL=gemini-3.8-flash` with `GEMINI_FALLBACK_MODEL=gemini-3.5-flash-lite` (for `services/llm.py` to try before its deterministic fallback); `ELEVEN_STT_MODEL=scribe_v3`; `ELEVEN_TTS_MODEL=eleven_v4_turbo`. The v4 family and Scribe v3 list both Telugu (te) and Tamil (ta).
- **Alternatives:** Keep `eleven_multilingual_v2` (no Telugu); `eleven_v4` (more expressive, slower than turbo for live kiosk prompts); `scribe_v2` (previous generation).
- **Consequences:** All four kiosk languages get live STT and TTS. IDs stay env-configurable, so a renamed or rate-limited model is a config change, not a code change.
