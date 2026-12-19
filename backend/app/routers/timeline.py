"""Timeline of scanned documents and today's intake."""
from fastapi import APIRouter

from ..models import TimelineOut
from ..services.timeline import build_timeline

router = APIRouter(prefix="/api", tags=["timeline"])


@router.get("/timeline/{session_id}", response_model=TimelineOut)
def timeline(session_id: str) -> TimelineOut:
    """Chronological merge of documents (by document date) and intake."""
    return TimelineOut(events=build_timeline(session_id))
