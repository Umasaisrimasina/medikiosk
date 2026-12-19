"""Document OCR with Gemini vision (via services/llm.py) plus deterministic post-processing.

Rules enforced here, not left to the model:
- NEVER guess: a medicine without a readable name, or a lab without a readable value, is kept with
  null fields and `uncertain: true`. Low confidence also forces `uncertain`.
- `abnormal` uses the range PRINTED on the report first; `lab_ranges.py` only when none is printed
  (recorded in `ref_range_source`).
"""
import json
import logging
import time
import uuid
from pathlib import Path
from typing import Optional

from pydantic import BaseModel, Field

from ..config import get_settings
from ..db import get_conn
from ..models import DocType, OcrDiagnosis, OcrLab, OcrMedication, OcrResult
from . import lab_ranges, llm
from .sessions import now_iso, storage_path

log = logging.getLogger(__name__)
UNCERTAIN_BELOW = 0.6
ALLOWED_TYPES = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp",
                 "image/heic": ".heic", "image/heif": ".heif", "application/pdf": ".pdf"}
MIME_BY_EXT = {v: k for k, v in ALLOWED_TYPES.items()}
MAX_BYTES = 10 * 1024 * 1024

PROMPT = """You read a photo of an Indian medical document (prescription, lab report, diagnosis note,
discharge summary or medicine record). Extract it into the JSON schema.
Rules:
- Copy only what is visible. NEVER guess or infer a medicine name, dose, or lab value. If something is
  unreadable, set its value to null, uncertain=true, and list up to 3 plausible readings in `alternatives`.
- confidence is 0 to 1 per item. doc_date is YYYY-MM-DD or null.
- For labs copy the reference range printed on the report into ref_range (null if none printed).
  Leave ref_range_source "report" if printed, else "none". Set abnormal "unknown"; code computes it.
- bbox is [ymin, xmin, ymax, xmax] normalised 0-1000 when you can localise the item, else null.
- Do not diagnose or give advice. Add short `warnings` for anything partially readable.
"""


class OcrExtraction(BaseModel):
    """What the vision model returns (doc_id and image_url are added by the service)."""

    doc_type: DocType = "other"
    doc_date: Optional[str] = None
    prescriber: Optional[str] = None
    medications: list[OcrMedication] = Field(default_factory=list)
    labs: list[OcrLab] = Field(default_factory=list)
    diagnoses: list[OcrDiagnosis] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)


def _fix_medication(m: OcrMedication) -> OcrMedication:
    """Enforce the no-guess rule on one medicine."""
    if not (m.name or "").strip() or m.confidence < UNCERTAIN_BELOW:
        m.uncertain = True
    if not (m.name or "").strip():
        m.name = None
    return m


def _fix_lab(lab: OcrLab) -> OcrLab:
    """Compute abnormal: printed range first, fallback table second; flag unreadable values."""
    if not (lab.value or "").strip():
        lab.value, lab.uncertain = None, True
    if lab.confidence < UNCERTAIN_BELOW:
        lab.uncertain = True
    printed = lab.ref_range if lab_ranges.parse_range(lab.ref_range) else None
    if printed:
        lab.ref_range_source = "report"
    elif (fb := lab_ranges.fallback_range(lab.test)):
        lab.ref_range, lab.ref_range_source = fb, "fallback"
    else:
        lab.ref_range, lab.ref_range_source = None, "none"
    lab.abnormal = lab_ranges.classify(lab.value, lab.ref_range)
    return lab


def postprocess(ex: OcrExtraction) -> OcrExtraction:
    """Apply no-guess and abnormal rules; add a doctor-facing warning when anything is uncertain."""
    ex.medications = [_fix_medication(m) for m in ex.medications]
    ex.labs = [_fix_lab(lab) for lab in ex.labs]
    for d in ex.diagnoses:
        if d.confidence < UNCERTAIN_BELOW:
            d.uncertain = True
    uncertain = sum(i.uncertain for i in [*ex.medications, *ex.labs, *ex.diagnoses])
    note = "Some fields were unreadable or low confidence and are left for the doctor to verify."
    if uncertain and note not in ex.warnings:
        ex.warnings.append(note)
    return ex


# ===== Demo OCR stub (enabled by OCR_DEMO_STUB / settings.ocr_demo_stub) ======================
# For a deterministic demo deploy where the vision LLM may be unavailable or variable, `extract()`
# returns canned demo extractions instead of calling the model. The document is picked by filename:
# a lab report maps to the CBC + biochemistry panel, anything else to the prescription. Off by
# default (real OCR); turned on via the OCR_DEMO_STUB env var.
STUB_DELAY_S = 2.5  # fake "reading the image" pause so it feels like real OCR

_DEMO_PRESCRIPTION = {
    "doc_type": "prescription", "doc_date": "2025-11-12", "prescriber": "Dr. S. Rao",
    "medications": [
        {"name": "Metformin", "dose": "500 mg", "frequency": "BD", "duration": "30 days",
         "route": "oral", "confidence": 0.93, "uncertain": False},
        {"name": "Amlodipine", "dose": None, "frequency": "OD", "duration": "30 days",
         "route": "oral", "confidence": 0.45, "uncertain": True, "alternatives": ["2.5 mg", "5 mg"]},
    ],
    "labs": [], "diagnoses": [],
    "warnings": ["Some fields were unreadable or low confidence and are left for the doctor to verify."],
}

# Values and printed ranges from Ravi Kumar's synthetic CBC + biochemistry report (Mar 2026).
# abnormal flags are computed by postprocess() from the printed ranges (ref_range_source="report").
def _lab(test, value, unit, ref_range):
    return {"test": test, "value": value, "unit": unit, "ref_range": ref_range,
            "ref_range_source": "report" if ref_range else "none", "confidence": 0.97}


_DEMO_LAB_REPORT = {
    "doc_type": "lab_report", "doc_date": "2026-03-14", "prescriber": "Dr. S. Reddy",
    "medications": [],
    "labs": [
        _lab("Hemoglobin", "10.2", "g/dL", "13.0 - 17.0"),
        _lab("Total Leucocyte Count", "7800", "cumm", "4000 - 11000"),
        _lab("Neutrophils", "62", "%", "40 - 80"),
        _lab("Lymphocyte", "30", "%", "20 - 40"),
        _lab("Eosinophils", "4", "%", "1 - 6"),
        _lab("Monocytes", "3", "%", "2 - 10"),
        _lab("Basophils", "1", "%", "< 2"),
        _lab("Platelet Count", "2.4", "lakhs/cumm", "1.5 - 4.1"),
        _lab("Total RBC Count", "4.1", "million/cumm", "4.5 - 5.5"),
        _lab("Hematocrit, HCT", "33", "%", "40 - 50"),
        _lab("Mean Corpuscular Volume, MCV", "80.5", "fL", "83 - 101"),
        _lab("Mean Cell Haemoglobin, MCH", "24.9", "pg", "27 - 32"),
        _lab("Mean Cell Haemoglobin Con, MCHC", "30.9", "g/dL", "31.5 - 34.5"),
        _lab("Glycated Haemoglobin, HbA1c", "8.2", "%", "4.0 - 5.6"),
        _lab("Estimated Average Glucose", "189", "mg/dL", None),
        _lab("Fasting Blood Glucose", "156", "mg/dL", "70 - 100"),
        _lab("Serum Creatinine", "1.0", "mg/dL", "0.7 - 1.3"),
    ],
    "diagnoses": [],
    "warnings": ["SYNTHETIC DEMO DOCUMENT — FICTIONAL PATIENT. Haemoglobin and red cell indices are "
                 "below range; HbA1c and fasting glucose are above range. Please correlate clinically."],
}


def _is_lab_report(filename: Optional[str]) -> bool:
    """Pick the canned document by filename (lab/report/cbc/blood -> lab report, else prescription)."""
    low = (filename or "").lower()
    return any(k in low for k in ("lab", "report", "cbc", "blood", "haem", "hema"))


def _demo_stub(filename: Optional[str]) -> OcrExtraction:
    """Canned extraction for the demo deploy, after a short 'reading' pause."""
    time.sleep(STUB_DELAY_S)
    spec = _DEMO_LAB_REPORT if _is_lab_report(filename) else _DEMO_PRESCRIPTION
    return postprocess(OcrExtraction.model_validate(spec))
# ===== end demo OCR stub ======================================================================


def extract(data: bytes, mime: str, filename: Optional[str] = None) -> OcrExtraction:
    """Run vision extraction; without an LLM return an empty extraction with a warning."""
    if get_settings().ocr_demo_stub:
        return _demo_stub(filename)
    try:
        ex = llm.generate_json(PROMPT, OcrExtraction, images=[(data, mime)])
    except llm.LLMUnavailable:
        ex = OcrExtraction(warnings=["Automatic reading is unavailable. Please review the "
                                     "original image."])
    return postprocess(ex)


def save_document(session_id: str, data: bytes, mime: str, ex: OcrExtraction,
                  doc_id: Optional[str] = None) -> OcrResult:
    """Store the image under storage/{session}/ and the extraction in SQLite; return the API result."""
    doc_id = doc_id or f"d-{uuid.uuid4().hex[:12]}"
    folder = storage_path(session_id)
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"{doc_id}{ALLOWED_TYPES[mime]}"
    path.write_bytes(data)
    result = OcrResult(doc_id=doc_id, image_url=f"/api/documents/{doc_id}/image",
                       **ex.model_dump())
    with get_conn() as conn:
        conn.execute("INSERT INTO documents (id, session_id, doc_type, doc_date, prescriber, "
                     "image_path, extracted_json, created_at) VALUES (?,?,?,?,?,?,?,?)",
                     (doc_id, session_id, result.doc_type, result.doc_date, result.prescriber,
                      str(path), result.model_dump_json(), now_iso()))
    return result


def process_upload(session_id: str, data: bytes, mime: str,
                   filename: Optional[str] = None) -> OcrResult:
    """Extract and persist one uploaded document."""
    return save_document(session_id, data, mime, extract(data, mime, filename))


def list_documents(session_id: str) -> list[dict]:
    """All documents of a session as dicts with `extracted` decoded (oldest upload first)."""
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM documents WHERE session_id=? ORDER BY created_at, id",
                            (session_id,)).fetchall()
    out = []
    for r in rows:
        d = dict(r)
        d["extracted"] = json.loads(d.pop("extracted_json") or "{}")
        out.append(d)
    return out
