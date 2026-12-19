"""Smoke tests: health and every stub route return contract-shaped JSON."""
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)
SID = "a3f1c0de-0000-4000-8000-000000000042"


def test_health():
    r = client.get("/api/health")
    assert r.status_code == 200
    assert set(r.json()) == {"ok", "llm", "voice"}


def test_session_and_consent():
    assert client.post("/api/session", json={"kiosk_id": "03"}).status_code == 201
    ok = client.post("/api/consent", json={"session_id": SID, "accepted": True, "lang": "hi"})
    assert ok.json()["ok"] is True
    bad = client.post("/api/consent", json={"session_id": SID, "accepted": False, "lang": "hi"})
    assert bad.status_code == 400


def test_intake_and_triage():
    r = client.post("/api/intake/next", json={"session_id": SID, "lang": "en"})
    assert r.json()["question_id"] == "chief_complaint"
    t = client.post("/api/triage", json={"text": "hello", "lang": "en"}).json()
    assert t["level"] == "none"


def test_ocr_and_documents():
    r = client.post("/api/ocr", data={"session_id": SID}, files={"file": ("a.png", b"x", "image/png")})
    assert r.json()["doc_type"] == "prescription"
    assert client.get("/api/documents/d1/image").headers["content-type"] == "image/png"
    body = {"corrections": [{"path": "medications[0].dose", "old": None, "new": "2 mg"}]}
    assert client.put("/api/documents/d1", json=body).json()["applied"][0]["verified"] is True


def test_timeline_summary_fhir_queue():
    assert client.get(f"/api/timeline/{SID}").json()["events"]
    s = client.post(f"/api/summary/{SID}", json={}).json()
    assert s["disclaimer"].startswith("Assists intake")
    assert client.put(f"/api/summary/{SID}", json=s).status_code == 200
    assert client.get(f"/api/fhir/{SID}").json()["type"] == "collection"
    assert client.get(f"/api/fhir/{SID}/validate").json()["valid"] is True
    assert client.get("/api/queue").json()[0]["red_flag_level"] == "emergency"


def test_alerts_voice_demo():
    assert client.post("/api/alerts/al1/ack", json={"staff_name": "Priya"}).json()["status"] == "acknowledged"
    assert client.post("/api/alerts/al1/resolve").json()["status"] == "resolved"
    assert client.get(f"/api/session/{SID}/alert").json()["status"] == "none"
    stt = client.post("/api/stt", data={"lang": "te"}, files={"file": ("a.webm", b"x", "audio/webm")})
    assert stt.json()["provider"] == "none"
    assert client.post("/api/tts", json={"text": "hi", "lang": "en"}).status_code == 503
    assert client.post("/api/demo/load?patient=routine").status_code == 200
    assert client.post("/api/demo/load?patient=x").status_code == 400


def test_spa_fallback(tmp_path, monkeypatch):
    """With a built SPA present, unknown paths serve index.html and /api typos stay 404."""
    from fastapi import FastAPI

    import app.main as main

    (tmp_path / "index.html").write_text("<html>spa</html>")
    fresh = FastAPI()
    monkeypatch.setattr(main, "app", fresh)
    main._mount_spa(tmp_path)
    c = TestClient(fresh)
    assert "spa" in c.get("/doctor/123").text
    assert c.get("/api/nope").status_code == 404
