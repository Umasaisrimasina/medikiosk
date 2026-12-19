"""Load fictional demo patients (data/demo_patients.json) into fully populated sessions."""
import json
import uuid
from functools import lru_cache
from pathlib import Path

from ..db import get_conn
from . import alerts_bus, ocr_service, redflags, sessions, summary
from .ocr_service import OcrExtraction

DATA = Path(__file__).resolve().parent.parent / "data"


@lru_cache
def load_patients() -> dict:
    """Read demo_patients.json once."""
    return json.loads((DATA / "demo_patients.json").read_text(encoding="utf-8"))


def _drop_previous(token: str) -> None:
    """Remove an earlier load of the same demo token so the queue never shows duplicates."""
    with get_conn() as conn:
        ids = [r["id"] for r in conn.execute("SELECT id FROM sessions WHERE token=?", (token,))]
    for sid in ids:
        sessions.delete_session(sid)


def _store_consent(sid: str, lang: str) -> None:
    """Record the consent the demo patient 'gave' at the kiosk."""
    with get_conn() as conn:
        conn.execute("INSERT INTO consents (id, session_id, accepted, lang, timestamp) "
                     "VALUES (?,?,?,?,?)", (f"c-{uuid.uuid4().hex[:12]}", sid, 1, lang, sessions.now_iso()))


def _store_answers(sid: str, spec: dict) -> None:
    """Save every scripted answer, attaching the verbatim quote to its field."""
    quotes = {q["field"]: q for q in spec.get("quotes", [])}
    for field, value in spec["answers"].items():
        q = quotes.get(field)
        sessions.save_answer(sid, None, field, value, q["text"] if q else None,
                             q["lang"] if q else spec["lang"], "text" if q else "tap")


def _store_documents(sid: str, spec: dict) -> None:
    """Save each demo document image and its (already extracted) data, applying the OCR rules."""
    for doc in spec.get("documents", []):
        data = (DATA / "demo_docs" / doc["file"]).read_bytes()
        fields = {k: doc[k] for k in ("doc_type", "doc_date", "prescriber", "medications", "labs",
                                      "diagnoses", "warnings")}
        ex = ocr_service.postprocess(OcrExtraction.model_validate(fields))
        ocr_service.save_document(sid, data, doc["mime"], ex)


def _raise_emergency(sid: str, spec: dict) -> None:
    """Run the real triage on the scripted complaint so the alert is raised exactly as at the kiosk."""
    for q in spec.get("quotes", []):
        result = redflags.triage_text(q["text"], q["lang"], use_llm=False)
        alerts_bus.raise_alert(sid, result)


def load(patient: str) -> str | None:
    """Create the demo session for 'routine' or 'emergency'; None when the name is unknown."""
    spec = load_patients().get(patient)
    if spec is None:
        return None
    _drop_previous(spec["token"])
    sid = sessions.create_session(kiosk_id=spec["kiosk_id"], token=spec["token"], lang=spec["lang"])["session_id"]
    _store_consent(sid, spec["lang"])
    _store_answers(sid, spec)
    _store_documents(sid, spec)
    _raise_emergency(sid, spec)
    summary.generate(sid)
    return sid
