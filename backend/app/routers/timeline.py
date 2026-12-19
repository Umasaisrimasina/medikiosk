"""Timeline (STUB)."""
from fastapi import APIRouter

from ..models import TimelineEvent, TimelineOut

router = APIRouter(prefix="/api", tags=["timeline"])


@router.get("/timeline/{session_id}", response_model=TimelineOut)
def timeline(session_id: str) -> TimelineOut:
    """Chronological merge of documents and intake (placeholder events)."""
    return TimelineOut(
        events=[
            TimelineEvent(date="2026-11-02", type="medication", title="Metformin 500 mg",
                          detail="BD, 30 days", source_doc_id="d-7c210000"),
            TimelineEvent(date="2026-11-02", type="lab", title="HbA1c 8.2%",
                          detail="High (ref 4.0-5.6)", abnormal=True, source_doc_id="d-7c210000"),
        ]
    )
