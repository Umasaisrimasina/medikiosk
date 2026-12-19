# MediKiosk feature list and priorities
Build every **P0** end to end (deployed) before starting **P1**. **P2** only if time remains.
Cut order if behind: P2 first, then P1 from the bottom of its list up.

## P0: must work in the demo (target: all done and deployed by 1:15)
| # | Feature | CH-17 link |
|---|---|---|
| P0-1 | Consent screen (DPDP-aligned) + withdraw = delete | D4 |
| P0-2 | Language choice: English, Hindi, Telugu (4 big spoken cards; Tamil card present) | D1 |
| P0-3 | Icon-touch intake: symptom grid, body map, pain scale, SOCRATES backbone from questions.json | D1 |
| P0-4 | Voice intake: push-to-talk → STT (ElevenLabs, browser fallback) → confirm transcript → spoken questions | D1, E1 |
| P0-5 | Slot-filling: one spoken answer fills several fields; filled questions are skipped | D1 |
| P0-6 | Emergency detection at every answer: rules lexicon (en/hi/te/ta) + LLM double-check | D2 |
| P0-7 | Emergency on kiosk: full-screen overlay + spoken instruction in the patient's language | D2 |
| P0-8 | Staff alert on the doctor screen in real time (SSE): toast + chime + alert card + Acknowledge → kiosk shows "Staff is coming" | D2 |
| P0-9 | OCR of prescriptions and lab reports (Gemini vision) with uncertain fields flagged, never guessed | D3, E2 |
| P0-10 | Timeline by date with abnormal values (printed range first) | D3 |
| P0-11 | Doctor queue (emergency first) + patient page with editable summary + Approve | D4 |
| P0-12 | FHIR R4 export, validated with fhir.resources, "FHIR R4 ✓ valid" badge | D4, E4 |
| P0-13 | Demo mode: Ravi Kumar (Telugu, routine) and Lakshmi Devi (Hindi, emergency) | demo |
| P0-14 | Deployed on Render, README with acknowledgements, no secrets | rules |

## P1: should have (13:15–14:15 if P0 is done)
| # | Feature | CH-17 link |
|---|---|---|
| P1-1 | Doctor Documents view: original image beside extracted data, uncertain fields amber, doctor corrects + verifies (logged) | D3, E2 |
| P1-2 | Adaptive follow-ups: up to 2 LLM questions after the backbone, in the patient's language, live TTS | D1 |
| P1-3 | AYUSH mode on the kiosk + AYUSH tab on the doctor page (physician-only items editable) | D1 |
| P1-4 | Clinical observations field on the doctor page (included in FHIR) | D4 |
| P1-5 | Tamil fully voiced (strings + questions + STT/TTS) | D1 |
| P1-6 | Noise handling: echo cancellation, noise suppression, AGC; icon fallback after 2 failed recognitions | E1 |
| P1-7 | Eval scripts + docs/EVAL_RESULTS.md: ASR WER and symptom-capture accuracy (clean vs noisy), OCR field precision/recall | E1, E2 |
| P1-8 | Pre-rendered prompt audio (ElevenLabs or Chatterbox) for zero-delay questions | E3 |

## P2: nice to have
| # | Feature |
|---|---|
| P2-1 | Bounding boxes drawn on the document image for each extracted field |
| P2-2 | Live interim transcript while the patient speaks (browser recogniser), replaced by the Scribe final |
| P2-3 | Print view (one A4 page) |
| P2-4 | Webcam capture on laptops (file upload and drag-and-drop are P0) |
| P2-5 | /styleguide route, grain texture, DateStrip, ActionSheet |
