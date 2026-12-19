"""Standalone triage (STUB: always returns no red flag)."""
from fastapi import APIRouter

from ..models import TriageRequest, TriageResult

router = APIRouter(prefix="/api", tags=["triage"])


@router.post("/triage", response_model=TriageResult)
def triage(body: TriageRequest) -> TriageResult:
    """Rules-first red-flag check (real lexicon matching arrives in Step 1)."""
    return TriageResult(red_flag=False, level="none", reasons=[], source="rules")
