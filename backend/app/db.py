"""SQLite helpers. Schema per docs/ARCHITECTURE.md section 3 (tables are filled in by later steps)."""
import sqlite3
from contextlib import contextmanager
from typing import Iterator

from .config import get_settings

SCHEMA = """
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY, token TEXT NOT NULL, kiosk_id TEXT, lang TEXT,
  created_at TEXT NOT NULL, expires_at TEXT
);
CREATE TABLE IF NOT EXISTS consents (
  id TEXT PRIMARY KEY, session_id TEXT NOT NULL, accepted INTEGER NOT NULL,
  lang TEXT, timestamp TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS answers (
  id INTEGER PRIMARY KEY AUTOINCREMENT, session_id TEXT NOT NULL, question_id TEXT,
  field TEXT, value TEXT, raw_text TEXT, lang TEXT, input_mode TEXT, created_at TEXT
);
CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY, session_id TEXT NOT NULL, doc_type TEXT, doc_date TEXT,
  prescriber TEXT, image_path TEXT, extracted_json TEXT, created_at TEXT
);
CREATE TABLE IF NOT EXISTS corrections (
  id INTEGER PRIMARY KEY AUTOINCREMENT, document_id TEXT NOT NULL, path TEXT, old TEXT,
  new TEXT, verified INTEGER DEFAULT 1, by TEXT, timestamp TEXT
);
CREATE TABLE IF NOT EXISTS summaries (
  session_id TEXT PRIMARY KEY, json TEXT, review_status TEXT, generated_at TEXT,
  approved_by TEXT, approved_at TEXT
);
CREATE TABLE IF NOT EXISTS alerts (
  id TEXT PRIMARY KEY, session_id TEXT NOT NULL, level TEXT, name TEXT, token TEXT,
  kiosk_id TEXT, reasons_json TEXT, status TEXT, created_at TEXT, ack_by TEXT, ack_at TEXT
);
"""


@contextmanager
def get_conn() -> Iterator[sqlite3.Connection]:
    """Yield a SQLite connection that commits on success and always closes."""
    conn = sqlite3.connect(get_settings().database_url)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    """Create all tables if they do not exist."""
    with get_conn() as conn:
        conn.executescript(SCHEMA)
