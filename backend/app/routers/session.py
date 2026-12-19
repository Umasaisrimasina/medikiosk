"""Session creation and withdrawal (STUB: placeholder data until Step 1)."""
from fastapi import APIRouter

from ..models import DeleteSessionOut, SessionCreate, SessionOut

router = APIRouter(prefix="/api", tags=["session"])


@router.post("/session", response_model=SessionOut, status_code=201)
def create_session(body: SessionCreate | None = None) -> SessionOut:
    """Create a kiosk session and assign a queue token."""
    return SessionOut(
        session_id="a3f1c0de-0000-4000-8000-000000000042",
        token="OPD-042",
        created_at="2026-12-19T09:41:12Z",
    )


@router.delete("/session/{session_id}", response_model=DeleteSessionOut)
def delete_session(session_id: str) -> DeleteSessionOut:
    """Right-to-withdraw: delete all session data and images."""
    return DeleteSessionOut(
        ok=True,
        deleted={"answers": 0, "documents": 0, "images": 0, "summary": 0, "alerts": 0},
    )
