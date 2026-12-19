# Product — MediKiosk

MediKiosk is an **AI "digital OPD receptionist" website** for Indian public hospitals (CH-17, SHORE'27).
While a patient waits, it interviews them by **voice or icon taps in English, Hindi, Telugu or Tamil**,
follows **SOCRATES** (plus an optional **AYUSH Dashavidha Pariksha** mode), detects emergencies at any
moment, reads photos of old prescriptions and reports, and hands the doctor an editable, approvable summary
with a validated **FHIR R4** export — all before the 2–5 minute consultation.

Tagline: *Every patient heard. Every history organized. Every second counts.*

## Users
- **Patient** — often older, low-literacy, speaks a regional language, may code-mix. Needs big targets, icons, audio, one question per screen.
- **OPD staff / nurse** — watches the dashboard; must be alerted to emergencies in real time and acknowledge them.
- **Doctor** — 2–5 min per patient; needs a scannable English summary (patient's own words quoted), editable, with documents and a FHIR export.

## Non-negotiable product rules
- **Never diagnoses or suggests treatment.** Assists intake only; clinicians decide. Show "Assists intake — not a medical diagnosis." on kiosk and doctor screens.
- Say **"DPDP-aligned"**, not compliant/certified (a checkbox is not full compliance).
- Label ABHA/ABDM as an **"ABDM-ready mock"**. Never claim a feature that doesn't actually work.
- **Fake/synthetic data only** — never real patient documents.
- Deterministic red-flag rules run **before** the LLM; the doctor edits and approves everything.

## Priorities (see docs/FEATURES.md)
Build **every P0 end-to-end and deployed before any P1**; **P2 only if time remains**.
Cut order if behind: **P2 first**, then P1 from the bottom of its list up. A working, deployed demo beats extra features.
