"""Document OCR with Gemini vision (via services/llm.py) plus deterministic post-processing.

Rules enforced here, not left to the model:
- NEVER guess: a medicine without a readable name, or a lab without a readable value, is kept with
  null fields and `uncertain: true`. Low confidence also forces `uncertain`.
- `abnormal` uses the range PRINTED on the report first; `lab_ranges.py` only when none is printed
  (recorded in `ref_range_source`).
"""
import json
import logging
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


def extract(data: bytes, mime: str) -> OcrExtraction:
    """Run vision extraction; without an LLM return an empty extraction with a warning."""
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


def process_upload(session_id: str, data: bytes, mime: str) -> OcrResult:
    """Extract and persist one uploaded document."""
    return save_document(session_id, data, mime, extract(data, mime))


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
