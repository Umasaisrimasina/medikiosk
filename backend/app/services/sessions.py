"""Session lifecycle: create (with queue token), look up, purge, and withdraw (delete everything)."""
import json
import re
import shutil
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Optional

from fastapi import HTTPException

from ..config import get_settings
from ..db import get_conn

RETENTION_HOURS = 24
FIRST_TOKEN = 43  # OPD-041 and OPD-042 are reserved for the demo patients


def now_iso() -> str:
    """Current UTC time as an ISO-8601 string ending in Z."""
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def storage_path(session_id: str) -> Path:
    """Folder that holds this session's uploaded images."""
    return Path(get_settings().storage_dir) / session_id


def _next_token(conn) -> str:
    """Allocate the next OPD-0xx token (one above the highest used)."""
    nums = [int(m.group(1)) for (t,) in conn.execute("SELECT token FROM sessions")
            if (m := re.fullmatch(r"OPD-(\d+)", t or ""))]
    return f"OPD-{max([FIRST_TOKEN - 1, *nums]) + 1:03d}"


def create_session(kiosk_id: Optional[str] = None, token: Optional[str] = None,
                   session_id: Optional[str] = None, lang: Optional[str] = None) -> dict:
    """Insert a new session and return {session_id, token, created_at}."""
    sid = session_id or str(uuid.uuid4())
    created = datetime.now(timezone.utc)
    expires = created + timedelta(hours=RETENTION_HOURS)
    fmt = "%Y-%m-%dT%H:%M:%SZ"
    with get_conn() as conn:
        tok = token or _next_token(conn)
        conn.execute("INSERT INTO sessions (id, token, kiosk_id, lang, created_at, expires_at) "
                     "VALUES (?,?,?,?,?,?)",
                     (sid, tok, kiosk_id, lang, created.strftime(fmt), expires.strftime(fmt)))
    return {"session_id": sid, "token": tok, "created_at": created.strftime(fmt)}


def get_session(session_id: str) -> dict:
    """Return the session row as a dict or raise 404."""
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM sessions WHERE id=?", (session_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="session not found")
    return dict(row)


def set_lang(session_id: str, lang: str) -> None:
    """Remember the patient's language on the session."""
    with get_conn() as conn:
        conn.execute("UPDATE sessions SET lang=? WHERE id=?", (lang, session_id))


def delete_session(session_id: str) -> dict[str, int]:
    """Delete every row and image belonging to the session; return counts."""
    counts = {"answers": 0, "documents": 0, "images": 0, "summary": 0, "alerts": 0}
    with get_conn() as conn:
        docs = [r["id"] for r in conn.execute("SELECT id FROM documents WHERE session_id=?",
                                              (session_id,))]
        for d in docs:
            conn.execute("DELETE FROM corrections WHERE document_id=?", (d,))
        for table, key in (("answers", "answers"), ("documents", "documents"),
                           ("summaries", "summary"), ("alerts", "alerts")):
            counts[key] = conn.execute(f"DELETE FROM {table} WHERE session_id=?",
                                       (session_id,)).rowcount
        conn.execute("DELETE FROM consents WHERE session_id=?", (session_id,))
        conn.execute("DELETE FROM sessions WHERE id=?", (session_id,))
    folder = storage_path(session_id)
    if folder.is_dir():
        counts["images"] = sum(1 for p in folder.iterdir() if p.is_file())
        shutil.rmtree(folder, ignore_errors=True)
    return counts


def purge_expired() -> int:
    """Withdraw every session past its retention period; return how many were removed."""
    with get_conn() as conn:
        ids = [r["id"] for r in conn.execute("SELECT id FROM sessions WHERE expires_at < ?",
                                             (now_iso(),))]
    for sid in ids:
        delete_session(sid)
    return len(ids)


# --- answers ------------------------------------------------------------------
def save_answer(session_id: str, question_id: Optional[str], field: str, value,
                raw_text: Optional[str], lang: str, input_mode: str) -> None:
    """Store one answer (value JSON-encoded; None means the patient skipped). Latest wins."""
    with get_conn() as conn:
        conn.execute("INSERT INTO answers (session_id, question_id, field, value, raw_text, lang, "
                     "input_mode, created_at) VALUES (?,?,?,?,?,?,?,?)",
                     (session_id, question_id, field, json.dumps(value, ensure_ascii=False),
                      raw_text, lang, input_mode, now_iso()))


def get_fields(session_id: str) -> dict:
    """Latest value per field (decoded). Skipped fields map to None."""
    with get_conn() as conn:
        rows = conn.execute("SELECT field, value FROM answers WHERE session_id=? ORDER BY id",
                            (session_id,)).fetchall()
    return {r["field"]: json.loads(r["value"]) if r["value"] is not None else None for r in rows}


def get_raw_texts(session_id: str) -> list[dict]:
    """Original free-text answers (for patient quotes in the summary)."""
    with get_conn() as conn:
        rows = conn.execute("SELECT field, raw_text, lang FROM answers WHERE session_id=? AND "
                            "raw_text IS NOT NULL AND raw_text<>'' ORDER BY id",
                            (session_id,)).fetchall()
    return [dict(r) for r in rows]
