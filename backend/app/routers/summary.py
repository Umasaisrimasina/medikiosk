"""Physician summary: generate from stored data, save doctor edits and approval."""
from fastapi import APIRouter

from ..models import Summary
from ..services import summary as svc

router = APIRouter(prefix="/api", tags=["summary"])


@router.post("/summary/{session_id}", response_model=Summary)
def generate_summary(session_id: str) -> Summary:
    """Generate the summary from stored answers and documents (body is ignored)."""
    return svc.generate(session_id)


@router.put("/summary/{session_id}", response_model=Summary)
def save_summary(session_id: str, body: Summary) -> Summary:
    """Save doctor edits; review_status 'approved' records the approval."""
    return svc.save_edits(session_id, body)
