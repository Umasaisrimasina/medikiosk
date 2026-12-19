"""Standalone triage of free text (also run inside /api/intake/next)."""
from fastapi import APIRouter

from ..models import TriageRequest, TriageResult
from ..services import redflags

router = APIRouter(prefix="/api", tags=["triage"])


@router.post("/triage", response_model=TriageResult)
def triage(body: TriageRequest) -> TriageResult:
    """Rules-first red-flag check with an optional LLM double-check."""
    return redflags.triage_text(body.text, body.lang)
