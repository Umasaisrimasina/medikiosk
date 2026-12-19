"""DPDP-aligned consent: purpose, data, viewers and retention are shown by the kiosk; we record the choice."""
import uuid

from fastapi import APIRouter, HTTPException

from ..db import get_conn
from ..models import ConsentIn, ConsentOut
from ..services import sessions

router = APIRouter(prefix="/api", tags=["consent"])


@router.post("/consent", response_model=ConsentOut)
def record_consent(body: ConsentIn) -> ConsentOut:
    """Record accepted consent; a refusal is a 400 per docs/API.md and stores nothing."""
    sessions.get_session(body.session_id)
    if not body.accepted:
        raise HTTPException(status_code=400, detail="consent not accepted")
    consent_id, ts = f"c-{uuid.uuid4().hex[:12]}", sessions.now_iso()
    with get_conn() as conn:
        conn.execute("INSERT INTO consents (id, session_id, accepted, lang, timestamp) "
                     "VALUES (?,?,?,?,?)", (consent_id, body.session_id, 1, body.lang, ts))
    sessions.set_lang(body.session_id, body.lang)
    return ConsentOut(ok=True, consent_id=consent_id, timestamp=ts)
