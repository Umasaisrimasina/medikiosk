# EVAL_RESULTS.md — MediKiosk evaluation (template)

Empty template — teammates fill the `TBD` rows once clips, documents and ground truth are ready. These three
tables are the proof behind CH-17's evaluation focus (ASR accuracy, Rx extraction, FHIR conformance).
Keep raw inputs + ground truth in `backend/app/data/eval/` (git-ignored if they contain anything sensitive;
these are synthetic, so they can be committed).

---

## 1. Noisy-OPD Indian-accent ASR (WER + capture accuracy)
**Run status:** NOT RUN. No clips or ground-truth CSV exist in `data/eval/asr/` yet, so no ASR measurements were taken. `TBD` means not measured. Run `python scripts/eval_asr.py --write-doc` once clips are added.

*Produced by `scripts/eval_asr.py` over team-recorded clips in `data/eval/asr/` vs a ground-truth CSV
(each phrase recorded once quietly and once with hospital background noise, with exact transcripts).*

| Language | Condition | Clips | WER % | Symptom capture % | Duration capture % | Medication capture % |
|---|---|---|---|---|---|---|
| English | clean | TBD | TBD | TBD | TBD | TBD |
| English | noisy | TBD | TBD | TBD | TBD | TBD |
| Hindi | clean | TBD | TBD | TBD | TBD | TBD |
| Hindi | noisy | TBD | TBD | TBD | TBD | TBD |
| Telugu | clean | TBD | TBD | TBD | TBD | TBD |
| Telugu | noisy | TBD | TBD | TBD | TBD | TBD |
| Tamil | clean | TBD | TBD | TBD | TBD | TBD |
| Tamil | noisy | TBD | TBD | TBD | TBD | TBD |
| Code-mixed | noisy | TBD | TBD | TBD | TBD | TBD |

Notes: WER = word error rate (lower is better). "Capture %" = whether the field was correctly slot-filled from
the utterance, which matters more than raw WER for intake. Record provider (elevenlabs/none) per run.

---

## 2. Handwritten Rx + lab OCR (field precision / recall)
**Run status:** NOT RUN. No fake prescriptions or ground-truth JSON exist in `data/eval/ocr/` yet, so no OCR measurements were taken. `TBD` means not measured. Run `python scripts/eval_ocr.py --write-doc` once they are added.

*Produced by `scripts/eval_ocr.py` comparing `/api/ocr` output to ground-truth JSON in `data/eval/ocr/` for the
fake prescriptions and lab report.*

| Field | True positives | False positives | False negatives | Precision | Recall |
|---|---|---|---|---|---|
| Medicine — name | TBD | TBD | TBD | TBD | TBD |
| Medicine — dose | TBD | TBD | TBD | TBD | TBD |
| Medicine — frequency (OD/BD/TDS) | TBD | TBD | TBD | TBD | TBD |
| Lab — test | TBD | TBD | TBD | TBD | TBD |
| Lab — value | TBD | TBD | TBD | TBD | TBD |
| Lab — unit | TBD | TBD | TBD | TBD | TBD |
| Lab — reference range | TBD | TBD | TBD | TBD | TBD |
| Abnormal flag (high/low/normal) | TBD | TBD | TBD | TBD | TBD |

Notes: an "uncertain"/null field that was genuinely unreadable is **not** counted as a false negative penalty —
the no-guess behaviour is correct. Record how many fields were correctly marked `uncertain`.

---

## 3. FHIR R4 validation
**Run status:** NOT RUN as a table. The pytest suite validates both demo bundles with `fhir.resources` (`backend/tests/test_fhir_demo.py`), but per-resource counts have not been recorded here.

*Produced by `GET /api/fhir/{session_id}/validate` (and pytest) using `fhir.resources` R4 models on both demo
patients' bundles.*

| Patient | Resource type | Count | Valid? | Errors |
|---|---|---|---|---|
| Ravi Kumar (routine) | Patient | TBD | TBD | TBD |
| Ravi Kumar (routine) | Encounter | TBD | TBD | TBD |
| Ravi Kumar (routine) | Condition | TBD | TBD | TBD |
| Ravi Kumar (routine) | Observation | TBD | TBD | TBD |
| Ravi Kumar (routine) | MedicationStatement | TBD | TBD | TBD |
| Ravi Kumar (routine) | AllergyIntolerance | TBD | TBD | TBD |
| Ravi Kumar (routine) | Flag | TBD | TBD | TBD |
| Ravi Kumar (routine) | Consent | TBD | TBD | TBD |
| Ravi Kumar (routine) | DocumentReference | TBD | TBD | TBD |
| Lakshmi Devi (emergency) | Bundle (all) | TBD | TBD | TBD |

Overall: bundle valid = **TBD** · total resources = **TBD** · validation errors = **TBD**.
