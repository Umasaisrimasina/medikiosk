"""Timeline: scanned documents (by document date) merged with today's intake, oldest first."""
from ..models import TimelineEvent
from . import ocr_service, sessions
from .intake_view import chief_complaint_text, duration_text, lab_title, med_title


def _doc_date(doc: dict) -> str:
    """Document date, else the upload date."""
    return doc.get("doc_date") or (doc.get("created_at") or "")[:10]


def _med_event(m: dict, date: str, doc_id: str) -> TimelineEvent:
    """One medicine as a timeline event."""
    detail = " · ".join(x for x in (m.get("frequency"), m.get("duration")) if x)
    return TimelineEvent(date=date, type="medication", title=med_title(m), detail=detail,
                         uncertain=bool(m.get("uncertain")), source_doc_id=doc_id)


def _lab_event(lab: dict, date: str, doc_id: str) -> TimelineEvent:
    """One lab value; abnormal when flagged high or low."""
    abn = lab.get("abnormal", "unknown")
    parts = [abn.capitalize()] if abn != "unknown" else []
    if lab.get("ref_range"):
        parts.append(f"(ref {lab['ref_range']})")
    return TimelineEvent(date=date, type="lab", title=lab_title(lab), detail=" ".join(parts),
                         abnormal=abn in ("high", "low"), uncertain=bool(lab.get("uncertain")),
                         source_doc_id=doc_id)


def document_events(doc: dict) -> list[TimelineEvent]:
    """All events of one stored document."""
    ex, date, did = doc["extracted"], _doc_date(doc), doc["id"]
    events = [_med_event(m, date, did) for m in ex.get("medications", [])]
    events += [_lab_event(lab, date, did) for lab in ex.get("labs", [])]
    events += [TimelineEvent(date=date, type="diagnosis", title=d.get("text") or "Unreadable diagnosis",
                             uncertain=bool(d.get("uncertain")), source_doc_id=did)
               for d in ex.get("diagnoses", [])]
    return events


def intake_event(session: dict, fields: dict) -> TimelineEvent | None:
    """Today's intake as one event (None when nothing was answered yet)."""
    if not fields.get("complaint"):
        return None
    dur = duration_text(fields)
    title = chief_complaint_text(fields) + (f", {dur}" if dur else "")
    sev = fields.get("severity")
    return TimelineEvent(date=session["created_at"][:10], type="intake", title=title,
                         detail=f"Severity {sev}/10" if sev is not None else "")


def build_timeline(session_id: str) -> list[TimelineEvent]:
    """Documents and intake merged by date (stable: documents before intake on the same day)."""
    session = sessions.get_session(session_id)
    events: list[TimelineEvent] = []
    for doc in ocr_service.list_documents(session_id):
        events += document_events(doc)
    intake = intake_event(session, sessions.get_fields(session_id))
    if intake:
        events.append(intake)
    return sorted(events, key=lambda e: (e.date, e.type == "intake"))
