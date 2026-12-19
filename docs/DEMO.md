# DEMO.md — MediKiosk live demo (CH-17)

Run on one laptop with **two browser windows side by side**: left = **kiosk** (`/`), right = **doctor
dashboard** (`/doctor`). Warm the Render URL ~5 min before (free tier sleeps). Mic permission granted,
volume up. Target: ~2.5 minutes.

Tagline to land on: **"Every patient heard. Every history organized. Every second counts."**

---

## 1. The 2.5-minute script

**(0:00–0:10) Set the scene.**
"Ravi garu walks into a government OPD. He speaks Telugu and can't read English. He has 3 minutes with the
doctor." On the kiosk tap **తెలుగు** — the card speaks its own name aloud. Everything switches to Telugu.

**(0:10–0:50) Voice intake + slot-filling.**
Consent (DPDP-aligned) → start. Speak in Telugu: *"నాకు మూడు రోజులుగా కడుపు నొప్పి ఉంది"* ("stomach pain
for three days"). Point out the **"✓ understood"** chips: *complaint* and *duration* were both filled from
one sentence — that is slot-filling, not a dumb form. Continue: tap the **lower-right abdomen** on the body
map, pick **7** on the pain scale, then answer **one adaptive follow-up** ("vomiting or fever?").

**(0:50–1:20) Document OCR.**
Open **Scan**. Drag in the handwritten **prescription** and the **lab report**. Medicines appear as cards;
**one dose is flagged amber "unclear handwriting"** — the AI never guessed it. The lab card shows
**HbA1c 8.2% in red**, flagged abnormal against the **range printed on the report** (not a generic table).

**(1:20–1:50) Doctor side.**
Switch to the dashboard: **Ravi is now in the queue.** Open him → the **summary is in English** with his own
**Telugu words quoted**. Go to **Documents**: correct the unclear dose **right beside the original image**,
add a **clinical observation**, click **Approve**, then **Download FHIR** — badge reads **"FHIR R4 ✓ valid"**.

**(1:50–2:20) The wow moment — real-time emergency.**
A second patient steps to the kiosk and says: *"I have severe chest pain and I cannot breathe properly."*
Instantly: the **kiosk interrupts full-screen and speaks** "Please stay here, staff are coming." At the same
moment the **dashboard chimes**, the tab title flashes, and a **red alert card** appears
(**Lakshmi Devi · OPD-042 · Kiosk 03**, reported symptoms, Immediate). Press **Acknowledge** → the kiosk
switches to **"Staff is coming."** Emphasise: the red-flag rules fired **before** any LLM call.

**(2:20–2:30) Close.**
"Every patient heard. Every history organized. Every second counts."

---

## 2. Ten likely judge questions (crisp answers)

1. **How is this different from a chatbot?** It's a guided clinical intake: a fixed SOCRATES backbone with
   icons and audio, deterministic red-flag triage, OCR into a timeline, and a validated FHIR export — not
   open-ended chat. It never diagnoses; it structures history for the doctor.
2. **What if the AI gets something wrong?** Every AI output is editable and must be doctor-approved. Uncertain
   handwriting is flagged, never guessed. Red flags come from deterministic rules first, so a model error
   can't *suppress* an emergency.
3. **Could the red-flag detector miss an emergency?** The rules lexicon (en/hi/te/ta + English for code-mixing)
   runs on every answer with no network dependency; the LLM can only **add** reasons, never remove a rule hit.
   See the phrase table in `docs/TESTCASES.md` (pytest). Recall is the priority over precision here.
4. **Hindi ASR in a noisy OPD?** ElevenLabs Scribe with echo-cancellation/noise-suppression/AGC, a
   confirm-transcript step, and an **icon fallback after two failed attempts**. We report WER clean vs noisy in
   `docs/EVAL_RESULTS.md`.
5. **Handwritten Rx accuracy?** Strict schema with per-field confidence; unreadable → null + "uncertain";
   patient confirms each medicine; doctor verifies against the original image. Field precision/recall in
   `EVAL_RESULTS.md`.
6. **Is it DPDP-compliant?** We say **DPDP-aligned**, not certified — consent before collection, stated
   purpose/retention (24h in demo), and withdrawal that deletes data and images. A checkbox alone isn't full
   compliance and we don't claim it.
7. **Prove FHIR conformance.** The bundle is validated with `fhir.resources` R4 models in code and in pytest;
   the UI shows "FHIR R4 ✓ valid" from `/api/fhir/{id}/validate`. We can download and open it live.
8. **How did you use AI tools?** Claude CLI wrote the planning docs; **Kiro built all the code**; Gemini runs
   at runtime (slot-filling, triage double-check, OCR, narrative); ElevenLabs does voice. All acknowledged in
   the README; we understand and can explain the code.
9. **Cost / scale?** Free tiers: one Render service, Gemini free tier, ElevenLabs behind a provider interface
   with a browser fallback. SQLite + in-memory SSE suit one kiosk cluster; the voice interface makes Bhashini
   a drop-in and Postgres/Redis a later swap.
10. **What's next?** Live ABDM sandbox integration (today ABHA is a labelled mock), more languages, and an
    offline mode on hospital tablets with pre-rendered audio.

---

## 3. Backup plan if Wi-Fi fails
- Play the **90-second backup video** recorded at ~2:20 PM (full happy path + the emergency moment).
- Keep the **warmed Render URL** open in both windows before judging so no cold start mid-demo.
- If the deploy is unreachable, run locally (`uvicorn` serving the built SPA) on the same two windows.
- Use **`/api/demo/load`** (Ravi / Lakshmi) so the demo never depends on live voice or a fresh scan.
- Hidden demo button: long-press the top-right corner of the kiosk to load a demo patient instantly.
