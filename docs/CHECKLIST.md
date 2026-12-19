# CHECKLIST.md — MediKiosk (CH-17 · SHORE'27)

Submission deadline **2:50 PM, 19 Dec**. Judging begins 3:00 PM. This is the gate list — nothing is "done"
until it is deployed on the live Render URL, committed, and pushed.

---

## 1. Rulebook submission items (Section G + F.3)
Everything here must be true before 2:50 PM.

- [ ] **Working prototype** — functional implementation of CH-17, all P0 features working end to end.
- [ ] **Live deployment URL** — public Render URL, opens the intended project, **tested from another device**
      before the deadline (not local-only).
- [ ] **GitHub repository shared with organisers** — judges can view the code (repo public or access granted).
- [ ] **README** present with: project summary, architecture diagram, **setup + run instructions**, env-var list,
      judge demo instructions, "how AI tools were used", and **Acknowledgements**.
- [ ] **Acknowledgements** list every third-party library, API, model, font **and** the design inspiration
      — credit the Dribbble shot "AI Health App Design & Brand Identity" by uxshahid. Never ship the name
      "Connectome", its logo, or its screenshots.
- [ ] **Presentation (PPT)** — 8 slides max (see the PPT outline in `docs/KIRO_BUILD.md` Part 5).
- [ ] **Live demo + backup video** — be ready to demo live; record a 90-second backup video (~2:20 PM).
- [ ] **Team details** — team name, member details, selected problem statement (CH-17).
- [ ] **Final commit hash** recorded and submitted — must identify the exact version being judged.
- [ ] **No secrets anywhere** — not in source, not in git history, **not in the built frontend bundle**.
      `.env` is git-ignored; only `.env.example` with placeholders is committed. Grep the repo + `dist/`
      for key patterns (`sk-`, `AIza`, `eleven`, `GROQ`, etc.) before submitting.
- [ ] **Meaningful commit history** — small, frequent, labelled commits. No single huge dump (organisers
      review large early additions for pre-built work).

---

## 2. Checkpoint gates

### Gate 10:30 — scaffold + first deploy (Kiro Step 0)
- [ ] Repo scaffolded per the "Repo layout"; stub routers return contract-shaped JSON.
- [ ] Multi-stage Dockerfile + `render.yaml`; `.env.example` + `.gitignore` committed.
- [ ] **Render web service live**; `GET /api/health` returns `{ok:true,...}` at the public URL.
- [ ] Render env vars added (Gemini, ElevenLabs, etc.); 4–6 small commits pushed.

### Gate 11:45 — checkpoint 1, end-to-end (Kiro Step 3)
- [ ] `feat/backend` + `feat/frontend` merged to main; `VITE_USE_MOCKS` off.
- [ ] pytest green; frontend build clean.
- [ ] Full walk-through in **two browser windows** (kiosk + dashboard): consent → Telugu → intake by taps
      **and** by voice → scan a demo Rx → summary → doctor queue → patient page → FHIR download.
- [ ] Chest-pain sentence → kiosk overlay + spoken instruction; dashboard toast + chime + alert card →
      Acknowledge → kiosk shows "Staff is coming".
- [ ] Every contract mismatch fixed; Render deploy confirmed at `/api/health`.

### Gate 1:15 — all P0 deployed + **feature freeze** (Kiro Step 4)
- [ ] **All P0 (P0-1…P0-14) working on the live URL.** No new features after this.
- [ ] Every frontend API call has a timeout + friendly error in the patient's language + fallback.
- [ ] `/api/demo/load` works for both patients and lands the doctor page in a clean state.
- [ ] Console errors, dead code, leftover mocks removed; secret scan of repo + bundle passes.
- [ ] Screens checked at 1366×768 and 1536×864 (primary), then 1024px and 390px.
- [ ] README finalised (architecture, features, setup, env, demo, AI-tools, acknowledgements).

### Gate 2:15 — final check (Kiro Step 5)
- [ ] Deployed URL works end to end with **both** demo patients **and** one live voice intake.
- [ ] Final commit hash recorded. **No refactoring after this.**

### Gate 2:40 — submit
- [ ] Submission form filled: live URL, repo link (access granted), PPT, team details, commit hash.
- [ ] Backup video attached/available. Confirm the submitted link opens the project.

---

## 3. Pre-judging list (run just before judges arrive)
- [ ] **Warm the Render URL ~5 minutes before** — the free tier sleeps when idle; the first request is slow.
- [ ] Kiosk and doctor dashboard open in **two browser windows**, side by side, logged into the demo.
- [ ] Load both demo patients once to confirm state; then reset.
- [ ] FHIR download works and the "FHIR R4 ✓ valid" badge shows green.
- [ ] Emergency **chime audio** is audible (volume up; browser allowed to autoplay/play on click).
- [ ] Mic permission granted in the browser for the live voice intake; push-to-talk (space bar) works.
- [ ] Backup 90-second video ready to play if Wi-Fi fails.
- [ ] Each team member can **explain two source files** (e.g. `redflags.py`, `fhir_builder.py`).
- [ ] PPT open and ready; tagline and 10 Q&A answers rehearsed (see `docs/DEMO.md`).
