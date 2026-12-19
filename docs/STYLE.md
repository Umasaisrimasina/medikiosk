# STYLE.md — MediKiosk conventions

## UI: see docs/Design.md
**All UI comes from `docs/Design.md`** — tokens (§2), components (§4), screens (§5), motion (§2.10), copy
(§6). **Look at `docs/design-references/` (all 7 images) before any UI work.** Build **laptop-first
(1280–1536px primary)**; phone (<1024px) is secondary. Never reproduce the "Connectome" name/logo; use our
own MediKiosk mark (Design.md §2.6). Never invent new colours, radii or components — use the tokens as given.

## Python (backend)
- Python 3.11. **Type hints on every signature**; a short docstring on every function and module.
- Small, single-purpose functions. Routers stay thin; logic lives in `services/`.
- **All LLM calls go only through `services/llm.py`** (`generate_json`): JSON mode, validated Pydantic output,
  20s timeout, 1 retry, then raise `LLMUnavailable` and fall back deterministically. No other file calls Gemini/Groq.
- Pydantic v2 models for every request/response (`models.py`), matching `docs/API.md` exactly.
- Deterministic safety code (`redflags.py`, `lab_ranges.py`) must work with **no network**.
- Never log transcripts or PII at INFO level.

## TypeScript / React (frontend)
- **TS strict mode** on. No `any` without a comment. Typed API client in `api/client.ts` matching `docs/API.md`.
- Small components, one responsibility each. Prefer composition over props explosion.
- **Token classes only — never raw hex** in components (map tokens in `tokens.css` + Tailwind `@theme`).
- **Every user-facing string lives in `frontend/src/i18n/strings.ts` as `{key:{en,hi,te,ta}}`.** Never
  hardcode text in a component. Mark Telugu/Tamil strings for the native-speaker teammate check.

## Accessibility (required)
- Every icon-only control has an `aria-label` in the active language.
- Focus ring: 2px `red` outline, offset 2px. Respect `prefers-reduced-motion`.
- **Never rely on colour alone** — triage badges, abnormal labs etc. always carry text/icon too.

## Git & secrets
- **Conventional commits** (`feat:`, `fix:`, `docs:`, `chore:`), small and often — organisers review large
  early dumps. Meaningful messages.
- **Never commit secrets.** Keys come from env vars only; `.env` is git-ignored; `.env.example` holds
  placeholders only. Check the built frontend bundle for leaked keys before shipping.

## Definition of done (every feature)
Works on the deployed Render URL · has a demo path · handles API failure gracefully (friendly message in the
patient's language + fallback) · committed with a clear message.
