"""Timeline merges documents (by document date) and intake with abnormal/uncertain flags."""
from fastapi.testclient import TestClient

from app.main import app
from app.services import llm, sessions

client = TestClient(app)
PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 20


def scan(sid, monkeypatch, **kw):
    monkeypatch.setattr(llm, "generate_json", lambda p, schema, images=None: schema(**kw))
    return client.post("/api/ocr", data={"session_id": sid},
                       files={"file": ("a.png", PNG, "image/png")}).json()


def test_timeline_orders_by_date_and_flags(monkeypatch):
    sid = client.post("/api/session", json={}).json()["session_id"]
    scan(sid, monkeypatch, doc_type="lab_report", doc_date="2026-11-02",
         labs=[{"test": "HbA1c", "value": "8.2", "unit": "%", "ref_range": "4.0-5.6", "confidence": 0.9}])
    scan(sid, monkeypatch, doc_type="prescription", doc_date="2026-10-01", medications=[
        {"name": "Metformin", "dose": "500 mg", "frequency": "BD", "duration": "30 days",
         "confidence": 0.9},
        {"name": "Glimepiride", "dose": None, "confidence": 0.4}])
    sessions.save_answer(sid, "chief_complaint", "complaint", "stomach_pain", None, "en", "tap")
    sessions.save_answer(sid, "onset", "onset", "1_3_days", None, "en", "tap")
    sessions.save_answer(sid, "severity", "severity", 7, None, "en", "tap")
    ev = client.get(f"/api/timeline/{sid}").json()["events"]
    assert [e["date"] for e in ev] == sorted(e["date"] for e in ev)
    assert ev[0]["title"] == "Metformin 500 mg" and ev[0]["detail"] == "BD · 30 days"
    assert ev[1]["uncertain"] is True
    lab = next(e for e in ev if e["type"] == "lab")
    assert lab["title"] == "HbA1c 8.2%" and lab["abnormal"] is True and "High" in lab["detail"]
    assert ev[-1]["type"] == "intake" and ev[-1]["detail"] == "Severity 7/10"
    assert ev[-1]["title"] == "Stomach pain, 1-3 days"


def test_timeline_404_and_empty():
    assert client.get("/api/timeline/nope").status_code == 404
    sid = client.post("/api/session", json={}).json()["session_id"]
    assert client.get(f"/api/timeline/{sid}").json() == {"events": []}
