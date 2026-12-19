"""Physician summary (STUB)."""
from fastapi import APIRouter

from ..models import HpiSocrates, Summary, SummaryMedication, SummaryPatient

router = APIRouter(prefix="/api", tags=["summary"])


def _placeholder(session_id: str) -> Summary:
    """Build a contract-shaped placeholder summary."""
    return Summary(
        patient=SummaryPatient(name="Ravi Kumar", age=52, sex="M", language="te", token="OPD-041"),
        chief_complaint="Lower-right abdominal pain",
        duration="3 days",
        hpi_socrates=HpiSocrates(site="Lower-right abdomen", severity="7/10"),
        current_medications=[SummaryMedication(name="Metformin", dose="500 mg", frequency="BD",
                                               route="oral", verified=False)],
        narrative_en="Placeholder summary.",
        generated_at="2026-12-19T09:52:00Z",
    )


@router.post("/summary/{session_id}", response_model=Summary)
def generate_summary(session_id: str) -> Summary:
    """Generate the summary from stored answers and documents."""
    return _placeholder(session_id)


@router.put("/summary/{session_id}", response_model=Summary)
def save_summary(session_id: str, body: Summary) -> Summary:
    """Save doctor edits; review_status 'approved' records the approval."""
    return body
