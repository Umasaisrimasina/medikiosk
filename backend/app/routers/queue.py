"""Doctor queue (STUB)."""
from fastapi import APIRouter

from ..models import QueueItem

router = APIRouter(prefix="/api", tags=["queue"])


@router.get("/queue", response_model=list[QueueItem])
def queue() -> list[QueueItem]:
    """Queue sorted emergency, urgent, then oldest (placeholder rows)."""
    return [
        QueueItem(session_id="b2000000", name="Lakshmi Devi", age=61, token="OPD-042",
                  language="hi", chief_complaint="Severe chest pain, cannot breathe",
                  red_flag_level="emergency", created_at="2026-12-19T09:41:40Z"),
        QueueItem(session_id="a3000000", name="Ravi Kumar", age=52, token="OPD-041",
                  language="te", chief_complaint="Lower-right abdominal pain",
                  review_status="approved", created_at="2026-12-19T09:30:10Z"),
    ]
