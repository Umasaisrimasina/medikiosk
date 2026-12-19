"""Doctor queue."""
from fastapi import APIRouter

from ..models import QueueItem
from ..services import summary

router = APIRouter(prefix="/api", tags=["queue"])


@router.get("/queue", response_model=list[QueueItem])
def queue() -> list[QueueItem]:
    """Queue sorted emergency, urgent, then oldest."""
    return summary.queue()
