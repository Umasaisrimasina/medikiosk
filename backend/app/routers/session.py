"""Session creation and withdrawal."""
from fastapi import APIRouter

from ..models import DeleteSessionOut, SessionCreate, SessionOut
from ..services import sessions

router = APIRouter(prefix="/api", tags=["session"])


@router.post("/session", response_model=SessionOut, status_code=201)
def create_session(body: SessionCreate | None = None) -> SessionOut:
    """Create a kiosk session and assign a queue token (also purges expired sessions)."""
    sessions.purge_expired()
    return SessionOut(**sessions.create_session(body.kiosk_id if body else None))


@router.delete("/session/{session_id}", response_model=DeleteSessionOut)
def delete_session(session_id: str) -> DeleteSessionOut:
    """Right-to-withdraw: delete all session data and images."""
    sessions.get_session(session_id)
    return DeleteSessionOut(ok=True, deleted=sessions.delete_session(session_id))
