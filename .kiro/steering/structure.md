# Structure — MediKiosk repo layout

```
backend/app/
  main.py  config.py  db.py  models.py
  routers/   session.py consent.py intake.py triage.py ocr.py documents.py timeline.py
             summary.py fhir.py queue.py alerts.py voice.py demo.py
  services/  llm.py socrates.py followups.py redflags.py ocr_service.py fhir_builder.py
             lab_ranges.py alerts_bus.py  voice/{base.py,elevenlabs.py,none.py}
  data/      questions.json  redflag_lexicon.json  demo_patients.json  eval/asr/  eval/ocr/
  storage/   (git-ignored) uploaded document images, deleted with the session
backend/tests/
frontend/src/
  api/client.ts  i18n/strings.ts  styles/tokens.css  voice/voice.ts
  pages/        Welcome Language Home Voice Kiosk Scan Done DoctorQueue DoctorPatient Styleguide
  components/ui/ (design-system components — Design.md §4)
  components/    BodyMap PainScale IconGrid MicButton RedFlagOverlay Timeline SummaryEditor
                 DocumentReview ProgressBar Disclaimer StaffAlertToast
frontend/public/audio/   pre-rendered prompts: {prompt_id}_{lang}.mp3
scripts/  prerender_audio.py  eval_asr.py  eval_ocr.py
Dockerfile  render.yaml  .env.example  README.md
```

## Where things go
- **All UI strings** → `frontend/src/i18n/strings.ts` as `{ key: { en, hi, te, ta } }`. Never hardcode text in components.
- **UI design tokens** (colours, radii, shadows — Design.md §2) → `frontend/src/styles/tokens.css`.
- **Design-system components** → `frontend/src/components/ui/`; feature components → `frontend/src/components/`.
- **Question bank / red-flag lexicon / demo patients** → `backend/app/data/*.json`.

## Reminders to Kiro
- **Read `docs/Design.md` and look at every image in `docs/design-references/` before any UI work.** Build **laptop-first** (1280–1536px primary); phone is secondary.
- Backend and frontend meet only through `docs/API.md`.
- Print `🧹 SAFE TO CLEAR THIS TERMINAL — …` whenever the current work is committed.
