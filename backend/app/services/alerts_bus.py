"""Staff alerts: SQLite rows plus an in-memory pub/sub feeding the SSE stream.

Single-instance assumption (one Render service): subscribers live in this process. Publishing may come
from a worker thread (sync endpoints), so it hands events to each subscriber's event loop safely.
"""
import asyncio
import json
import uuid
from typing import AsyncIterator, Optional

from ..db import get_conn
from ..models import TriageResult
from . import sessions

RANK = {"urgent": 1, "emergency": 2}
_subscribers: list[tuple[asyncio.AbstractEventLoop, asyncio.Queue]] = []


# --- pub/sub ---------------------------------------------------------------------------
def subscribe() -> asyncio.Queue:
    """Register the calling event loop as a subscriber; returns its queue."""
    queue: asyncio.Queue = asyncio.Queue()
    _subscribers.append((asyncio.get_running_loop(), queue))
    return queue


def unsubscribe(queue: asyncio.Queue) -> None:
    """Remove a subscriber queue."""
    _subscribers[:] = [(lp, q) for lp, q in _subscribers if q is not queue]


def publish(event: dict) -> None:
    """Push an event to every subscriber (thread-safe)."""
    for loop, queue in list(_subscribers):
        try:
            loop.call_soon_threadsafe(queue.put_nowait, event)
        except RuntimeError:  # loop already closed
            pass


async def event_stream(ping_seconds: float = 15) -> AsyncIterator[str]:
    """SSE text: a ping comment first, then `data:` lines per event and a ping every `ping_seconds`."""
    queue = subscribe()
    try:
        yield ": ping\n\n"
        while True:
            try:
                event = await asyncio.wait_for(queue.get(), timeout=ping_seconds)
                yield f"data: {json.dumps(event, ensure_ascii=False)}\n\n"
            except asyncio.TimeoutError:
                yield ": ping\n\n"
    finally:
        unsubscribe(queue)


# --- alert rows ---------------------------------------------------------------------------
def _row_to_event(row) -> dict:
    """Alert DB row -> the `alert` SSE event shape from docs/API.md."""
    return {"type": "alert", "alert_id": row["id"], "session_id": row["session_id"],
            "level": row["level"], "name": row["name"], "token": row["token"],
            "kiosk_id": row["kiosk_id"], "reasons": json.loads(row["reasons_json"] or "[]"),
            "status": row["status"], "created_at": row["created_at"]}


def _active_alert(conn, session_id: str):
    """Highest-level unresolved alert of the session, newest first."""
    rows = conn.execute("SELECT * FROM alerts WHERE session_id=? AND status<>'resolved' "
                        "ORDER BY created_at DESC", (session_id,)).fetchall()
    return max(rows, key=lambda r: RANK.get(r["level"], 0), default=None)


def raise_alert(session_id: str, result: TriageResult) -> Optional[dict]:
    """Create + publish an alert for an emergency/urgent result.

    Returns the new alert event, or None when the result is not a red flag or the session already has an
    unresolved alert of the same or higher level (no duplicate toasts for repeated answers).
    """
    if result.level not in RANK:
        return None
    sess = sessions.get_session(session_id)
    name = sessions.get_fields(session_id).get("name")
    with get_conn() as conn:
        existing = _active_alert(conn, session_id)
        if existing and RANK.get(existing["level"], 0) >= RANK[result.level]:
            return None
        alert_id = f"al-{uuid.uuid4().hex[:12]}"
        reasons = [r.model_dump() for r in result.reasons]
        conn.execute("INSERT INTO alerts (id, session_id, level, name, token, kiosk_id, reasons_json, "
                     "status, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
                     (alert_id, session_id, result.level, name if isinstance(name, str) else None,
                      sess["token"], sess["kiosk_id"], json.dumps(reasons, ensure_ascii=False),
                      "awaiting_ack", sessions.now_iso()))
        row = conn.execute("SELECT * FROM alerts WHERE id=?", (alert_id,)).fetchone()
    event = _row_to_event(row)
    publish(event)
    return event


def _get(conn, alert_id: str):
    """Fetch one alert row or None."""
    return conn.execute("SELECT * FROM alerts WHERE id=?", (alert_id,)).fetchone()


def set_status(alert_id: str, status: str, staff_name: Optional[str] = None) -> Optional[dict]:
    """Acknowledge or resolve an alert; publishes `alert_update`. None if the alert does not exist."""
    ts = sessions.now_iso()
    with get_conn() as conn:
        row = _get(conn, alert_id)
        if row is None:
            return None
        if status == "acknowledged":
            conn.execute("UPDATE alerts SET status=?, ack_by=?, ack_at=? WHERE id=?",
                         (status, staff_name, ts, alert_id))
        else:
            conn.execute("UPDATE alerts SET status=? WHERE id=?", (status, alert_id))
        row = _get(conn, alert_id)
    update = {"type": "alert_update", "alert_id": alert_id, "session_id": row["session_id"],
              "status": status, "staff_name": row["ack_by"], "updated_at": ts}
    publish(update)
    return update


def session_alert(session_id: str) -> dict:
    """What the kiosk polls: the session's active alert, or status 'none'."""
    with get_conn() as conn:
        row = _active_alert(conn, session_id)
    if row is None:
        return {"alert_id": None, "status": "none"}
    return {"alert_id": row["id"], "level": row["level"], "status": row["status"],
            "staff_name": row["ack_by"]}
