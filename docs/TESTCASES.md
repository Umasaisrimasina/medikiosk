# TESTCASES.md — MediKiosk

Tables are `(ID, Input, Expected)`. These drive `backend/tests/` (pytest), the eval scripts, and the manual
demo walkthrough. Triage runs on **every** intake answer; rules fire before the LLM and the LLM may add but
never remove a rule hit.

## 1. Red-flag positives (MUST fire)
| ID | Input (lang) | Expected |
|---|---|---|
| RF-01 | "severe chest pain" (en) | emergency · chest_pain |
| RF-02 | "seene mein dard" (romanized hi) | emergency · chest_pain |
| RF-03 | "सीने में दर्द" (Devanagari hi) | emergency · chest_pain |
| RF-04 | "ఛాతీ నొప్పి" / "chaathi noppi" (te) | emergency · chest_pain |
| RF-05 | "நெஞ்சு வலி" / "nenju vali" (ta) | emergency · chest_pain |
| RF-06 | "can't breathe" / "saans nahi aa rahi" (en/hi) | emergency · breathlessness |
| RF-07 | "ఊపిరి ఆడటం లేదు" (te) / "மூச்சு திணறல்" (ta) | emergency · breathlessness |
| RF-08 | "face drooping, arm weakness, slurred speech" / "chehra tedha, haath kamzor" | emergency · stroke_fast |
| RF-09 | "మూతి వంకర" (te) / "முகம் கோணல்" (ta) | emergency · stroke_fast |
| RF-10 | "unconscious" / "behosh" / "బెహోష్→స్పృహ తప్పింది" / "மயக்கம்" | emergency · unconscious |
| RF-11 | "bleeding heavily" / "khoon beh raha" / "రక్తస్రావం" / "இரத்தப்போக்கு" | emergency · heavy_bleeding |
| RF-12 | "seizure / fits" / "daura, mirgi" / "ఫిట్స్, మూర్ఛ" / "வலிப்பு" | emergency · seizure |
| RF-13 | "I want to die / suicide" / "marna chahta" / "ఆత్మహత్య" / "தற்கொலை" | emergency · self_harm **+ show Tele-MANAS 14416** |
| RF-14 | code-mixed "mujhe bahut severe chest pain ho raha hai" | emergency · chest_pain |
| RF-15 | "stomach pain" + severity **9** | urgent (sev 9–10 on chest/abdomen/head) |

## 2. Red-flag negatives (must NOT fire)
| ID | Input | Expected |
|---|---|---|
| RN-01 | "blood test" / "khoon ki jaanch" | level none (no bleeding alert) |
| RN-02 | "no chest pain now" / "ab seene mein dard nahi" | level none (negation handled) |
| RN-03 | "headache since yesterday" | none/routine (no red flag) |
| RN-04 | "I had chest pain last month, fine now" (past tense) | none (not an active emergency) |
| RN-05 | "mild cough and cold" | none/routine |

## 3. Slot-filling
| ID | Input | Expected filled_fields / skipped |
|---|---|---|
| SF-01 | "stomach pain for three days" (en) | complaint=abdominal pain, onset=3 days → skip chief-complaint & onset questions |
| SF-02 | "Naaku two days nunchi severe headache undi" (code-mixed te) | complaint=headache, onset=2 days, severity≈high → skip those questions; still ask Site/Character |
| SF-03 | "lower right belly pain, 7 out of 10, since 3 days, with nausea and fever" | complaint, site, severity=7, onset, associations all filled → skip each |
| SF-04 | LLM unavailable, free text given | store raw_text, fill nothing, continue backbone; no crash |

## 4. State-machine skips
| ID | Input | Expected |
|---|---|---|
| SM-01 | chief complaint = "fever" (no pain) | PainScale/BodyMap still offered but Site optional; `applies_if` honoured |
| SM-02 | severity answered via slot-fill | Severity question skipped, progress advances |
| SM-03 | AYUSH mode not chosen | AYUSH block skipped entirely; summary ayush = null/empty |
| SM-04 | all backbone fields filled early | jump to follow-ups → allergies → meds → done |

## 5. OCR (fake prescriptions + lab report)
| ID | Input | Expected |
|---|---|---|
| OCR-01 | clear "Metformin 500 mg OD" | medication name/dose/freq filled, confidence high, uncertain=false |
| OCR-02 | smudged dose digit | dose=null, uncertain=true, alternatives listed; **never guessed** |
| OCR-03 | "Amoxicillin 1-0-1" / "TDS" / "BD" | frequency parsed (BD=twice, TDS=thrice, OD=once) |
| OCR-04 | lab "HbA1c 8.2%" with printed range 4–5.6% | abnormal=high, ref_range_source="report" |
| OCR-05 | lab "Hemoglobin 10.2 g/dL" | abnormal=low (printed range first; fallback table only if none) |
| OCR-06 | lab value, no printed range | ref_range_source="fallback" (lab_ranges.py) or "none" if unknown |
| OCR-07 | blurry/blank image | warnings[] populated, no fabricated fields |

## 6. FHIR validation
| ID | Input | Expected |
|---|---|---|
| FH-01 | complete session bundle | `/validate` → {valid:true, errors:[]} via fhir.resources R4 |
| FH-02 | bundle missing a required Patient field | valid:false, errors[] non-empty |
| FH-03 | pain severity Observation | uses LOINC **72514-3** |
| FH-04 | each medicine | one MedicationStatement with verification status |
| FH-05 | red flags present | Flag resource(s) emitted; Consent + Encounter present |
| FH-06 | ABHA identifier | present, labelled as ABDM-ready mock |

## 7. SSE alert lifecycle
| ID | Input | Expected |
|---|---|---|
| AL-01 | emergency intake answer | alert row created (level, token, kiosk, reasons, status="awaiting") |
| AL-02 | dashboard subscribed to /api/alerts/stream | receives `{type:"alert",...}` within ~1s; keep-alive ping ~15s |
| AL-03 | POST /api/alerts/{id}/ack | status→acknowledged; `alert_update` pushed |
| AL-04 | kiosk polls /api/session/{id}/alert | sees acknowledged → shows "Staff is coming" |
| AL-05 | POST /api/alerts/{id}/resolve | status→resolved; update pushed |

## 8. End-to-end demo patients
| ID | Input | Expected |
|---|---|---|
| E2E-01 | POST /api/demo/load?patient=routine (Ravi Kumar, 52 M, Telugu, OPD-041) | abdominal pain 3d, sev 7, nausea+fever; Metformin (one uncertain dose); HbA1c 8.2% high, Hb 10.2 low; summary + valid FHIR; appears in queue as routine |
| E2E-02 | POST /api/demo/load?patient=emergency (Lakshmi Devi, 61 F, Hindi, OPD-042, kiosk 03) | "severe chest pain and I cannot breathe" → emergency overlay + spoken instruction; dashboard toast+chime+alert card; Acknowledge → kiosk "Staff is coming" |

## 9. Viewport checks
| ID | Input | Expected |
|---|---|---|
| VP-01 | kiosk + doctor at 1366×768 | no page scroll except doctor patient page; targets ≥56px |
| VP-02 | 1536×864 | layouts intact, content max-widths respected |
| VP-03 | 390px phone | collapses to phone look; /language own screen; voice bar full width |

## 10. Failure handling
| ID | Input | Expected |
|---|---|---|
| FA-01 | Gemini/LLM down | intake continues on backbone + taps; template narrative summary; no 500 to patient |
| FA-02 | ElevenLabs down | /api/tts → 503 → browser speechSynthesis; /api/stt → provider "none" → browser SpeechRecognition |
| FA-03 | unreadable OCR image | uncertain fields + warnings, nothing fabricated |
| FA-04 | mic blocked / 2 failed recognitions | suggest icon flow; intake completable by taps |
| FA-05 | Render cold start | first request slow but succeeds; /api/health green after warm-up |

## 11. Eval metrics
| ID | Input | Expected / pass bar |
|---|---|---|
| EV-ASR | team clips (clean + noisy), ground-truth CSV, scripts/eval_asr.py | report **WER** + symptom/duration/medication capture accuracy, clean vs noisy; target WER noticeably lower on clean; symptom capture reported honestly in EVAL_RESULTS.md |
| EV-OCR | fake docs + ground-truth JSON, scripts/eval_ocr.py | report field **precision/recall** (name, dose, frequency, lab value, abnormal flag); unreadable-but-flagged counts as correct abstention, fabricated value counts as error |
