"""Staff alerts: SSE stream, ack, resolve, kiosk poll (STUB)."""
import asyncio
from typing import AsyncIterator

from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from ..models import AlertAckIn, AlertUpdateOut, SessionAlertOut

router = APIRouter(prefix="/api", tags=["alerts"])


async def _events() -> AsyncIterator[str]:
    """Yield a keep-alive comment every 15 seconds (real alerts arrive in Step 1)."""
    while True:
        yield ": ping\n\n"
        await asyncio.sleep(15)


@router.get("/alerts/stream")
async def alerts_stream() -> StreamingResponse:
    """Server-Sent Events stream for the doctor dashboard."""
    return StreamingResponse(_events(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@router.post("/alerts/{alert_id}/ack", response_model=AlertUpdateOut)
def ack_alert(alert_id: str, body: AlertAckIn | None = None) -> AlertUpdateOut:
    """Acknowledge an alert."""
    return AlertUpdateOut(alert_id=alert_id, status="acknowledged",
                          staff_name=(body.staff_name if body else None),
                          updated_at="2026-12-19T09:41:58Z")


@router.post("/alerts/{alert_id}/resolve", response_model=AlertUpdateOut)
def resolve_alert(alert_id: str) -> AlertUpdateOut:
    """Mark an alert resolved."""
    return AlertUpdateOut(alert_id=alert_id, status="resolved", updated_at="2026-12-19T09:47:10Z")


@router.get("/session/{session_id}/alert", response_model=SessionAlertOut)
def session_alert(session_id: str) -> SessionAlertOut:
    """Kiosk polls this to learn if its emergency was acknowledged."""
    return SessionAlertOut(alert_id=None, status="none")
