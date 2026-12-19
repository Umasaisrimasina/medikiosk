"""Staff alerts: SSE stream, ack, resolve, kiosk poll."""
from typing import Optional

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from ..models import AlertAckIn, AlertUpdateOut, SessionAlertOut
from ..services import alerts_bus, sessions

router = APIRouter(prefix="/api", tags=["alerts"])


@router.get("/alerts/stream")
async def alerts_stream() -> StreamingResponse:
    """Server-Sent Events stream for the doctor dashboard (keep-alive ping every 15 s)."""
    return StreamingResponse(alerts_bus.event_stream(15), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


def _update(alert_id: str, status: str, staff_name: Optional[str] = None) -> AlertUpdateOut:
    """Apply a status change or raise 404."""
    result = alerts_bus.set_status(alert_id, status, staff_name)
    if result is None:
        raise HTTPException(status_code=404, detail="alert not found")
    return AlertUpdateOut(alert_id=alert_id, status=status, staff_name=result["staff_name"],
                          updated_at=result["updated_at"])


@router.post("/alerts/{alert_id}/ack", response_model=AlertUpdateOut)
def ack_alert(alert_id: str, body: AlertAckIn | None = None) -> AlertUpdateOut:
    """Acknowledge an alert (kiosk then shows 'Staff is coming')."""
    return _update(alert_id, "acknowledged", body.staff_name if body else None)


@router.post("/alerts/{alert_id}/resolve", response_model=AlertUpdateOut)
def resolve_alert(alert_id: str) -> AlertUpdateOut:
    """Mark an alert resolved."""
    return _update(alert_id, "resolved")


@router.get("/session/{session_id}/alert", response_model=SessionAlertOut)
def session_alert(session_id: str) -> SessionAlertOut:
    """Kiosk polls this to learn if its emergency was acknowledged."""
    sessions.get_session(session_id)
    return SessionAlertOut(**alerts_bus.session_alert(session_id))
