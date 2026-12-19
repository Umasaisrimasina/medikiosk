"""Stored documents: image lookup and audit-logged doctor corrections."""
import json
import re
from pathlib import Path

from fastapi import HTTPException

from ..db import get_conn
from ..models import AppliedCorrection, Correction
from . import lab_ranges
from .sessions import now_iso

PATH_RE = re.compile(r"^(medications|labs|diagnoses)\[(\d+)\]\.([a-z_]+)$")
EDITABLE = {"medications": {"name", "dose", "frequency", "duration", "route"},
            "labs": {"test", "value", "unit", "ref_range"},
            "diagnoses": {"text"}}


def get_document(doc_id: str) -> dict:
    """Return the documents row or raise 404."""
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM documents WHERE id=?", (doc_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="document not found")
    return dict(row)


def image_file(doc_id: str) -> Path:
    """Path of the stored image; 404 when the document or file is gone."""
    path = Path(get_document(doc_id)["image_path"] or "")
    if not path.is_file():
        raise HTTPException(status_code=404, detail="image not found")
    return path


def _parse_path(path: str) -> tuple[str, int, str]:
    """Split 'labs[0].value' into parts or raise 422."""
    m = PATH_RE.match(path or "")
    if not m or m.group(3) not in EDITABLE[m.group(1)]:
        raise HTTPException(status_code=422, detail=f"bad path: {path}")
    return m.group(1), int(m.group(2)), m.group(3)


def _recompute_lab(item: dict) -> None:
    """After a lab edit, refresh the abnormal flag from the (possibly corrected) range."""
    if not lab_ranges.parse_range(item.get("ref_range")):
        fb = lab_ranges.fallback_range(item.get("test", ""))
        item["ref_range"], item["ref_range_source"] = (fb, "fallback") if fb else (None, "none")
    item["abnormal"] = lab_ranges.classify(item.get("value"), item.get("ref_range"))


def apply_corrections(doc_id: str, corrections: list[Correction]) -> list[AppliedCorrection]:
    """Validate every path first, then apply, mark verified and write the audit log."""
    doc = get_document(doc_id)
    data = json.loads(doc["extracted_json"] or "{}")
    parsed = []
    for c in corrections:
        group, idx, key = _parse_path(c.path)
        if idx >= len(data.get(group, [])):
            raise HTTPException(status_code=422, detail=f"bad path: {c.path}")
        parsed.append((c, group, idx, key))
    applied, ts = [], now_iso()
    with get_conn() as conn:
        for c, group, idx, key in parsed:
            item = data[group][idx]
            item[key] = None if c.new is None else str(c.new)
            item["verified"], item["uncertain"] = True, False
            if group == "labs":
                _recompute_lab(item)
            conn.execute("INSERT INTO corrections (document_id, path, old, new, verified, by, "
                         "timestamp) VALUES (?,?,?,?,1,'doctor',?)",
                         (doc_id, c.path, None if c.old is None else str(c.old),
                          None if c.new is None else str(c.new), ts))
            applied.append(AppliedCorrection(path=c.path, old=c.old, new=c.new, timestamp=ts))
        conn.execute("UPDATE documents SET extracted_json=? WHERE id=?",
                     (json.dumps(data, ensure_ascii=False), doc_id))
    return applied
