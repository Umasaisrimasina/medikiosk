"""DPDP-aligned consent (STUB)."""
from fastapi import APIRouter, HTTPException

from ..models import ConsentIn, ConsentOut

router = APIRouter(prefix="/api", tags=["consent"])


@router.post("/consent", response_model=ConsentOut)
def record_consent(body: ConsentIn) -> ConsentOut:
    """Record consent; a refusal is a 400 per docs/API.md."""
    if not body.accepted:
        raise HTTPException(status_code=400, detail="consent not accepted")
    return ConsentOut(ok=True, consent_id="c-91ab0000", timestamp="2026-12-19T09:41:20Z")
