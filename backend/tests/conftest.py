"""Shared fixtures: a temp SQLite DB per test and no real LLM/network access."""
import os
import tempfile

_TMP = tempfile.mkdtemp(prefix="medikiosk-test-")
os.environ["DATABASE_URL"] = os.path.join(_TMP, "test.db")
os.environ["STORAGE_DIR"] = os.path.join(_TMP, "storage")
# Keep tests hermetic from a developer's .env (e.g. the demo OCR stub).
os.environ["OCR_DEMO_STUB"] = "false"
for _k in ("GEMINI_API_KEY", "GROQ_API_KEY", "ELEVENLABS_API_KEY"):
    os.environ[_k] = ""

import pytest  # noqa: E402

from app.config import get_settings  # noqa: E402
from app.db import get_conn, init_db  # noqa: E402

get_settings.cache_clear()


@pytest.fixture(autouse=True)
def clean_db():
    """Empty every table before each test so tests do not leak into each other."""
    init_db()
    with get_conn() as conn:
        tables = [r[0] for r in conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")]
        for t in tables:
            conn.execute(f"DELETE FROM {t}")
    yield
