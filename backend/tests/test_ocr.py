"""OCR service and document endpoints with the vision LLM mocked."""
import os

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services import lab_ranges, llm
from app.services.ocr_service import OcrExtraction

client = TestClient(app)
PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 20


def new_sid():
    return client.post("/api/session", json={}).json()["session_id"]


def mock_extraction(monkeypatch, **kw):
    monkeypatch.setattr(llm, "generate_json", lambda prompt, schema, images=None: schema(**kw))


def upload(sid, content=PNG, mime="image/png"):
    return client.post("/api/ocr", data={"session_id": sid}, files={"file": ("a.png", content, mime)})


LABS = {"doc_type": "lab_report", "doc_date": "2026-11-02", "labs": [
    {"test": "HbA1c", "value": "8.2", "unit": "%", "ref_range": "4.0 - 5.6",
     "ref_range_source": "report", "confidence": 0.9},
    {"test": "Hb", "value": "10.2", "unit": "g/dL", "ref_range": None, "confidence": 0.9},
    {"test": "Mystery", "value": "5", "unit": "x", "ref_range": None, "confidence": 0.9},
]}


def test_printed_range_first_then_fallback_then_unknown(monkeypatch):
    mock_extraction(monkeypatch, **LABS)
    labs = upload(new_sid()).json()["labs"]
    assert (labs[0]["abnormal"], labs[0]["ref_range_source"]) == ("high", "report")
    assert (labs[1]["abnormal"], labs[1]["ref_range_source"]) == ("low", "fallback")
    assert (labs[2]["abnormal"], labs[2]["ref_range_source"]) == ("unknown", "none")


def test_printed_range_beats_fallback(monkeypatch):
    lab = {"test": "Hemoglobin", "value": "10.2", "ref_range": "9.0-12.0", "confidence": 0.9}
    mock_extraction(monkeypatch, doc_type="lab_report", labs=[lab])
    out = upload(new_sid()).json()["labs"][0]
    assert out["abnormal"] == "normal" and out["ref_range_source"] == "report"


def test_no_guess_unreadable_is_uncertain(monkeypatch):
    mock_extraction(monkeypatch, doc_type="prescription", medications=[
        {"name": "Glimepiride", "dose": None, "confidence": 0.9},
        {"name": None, "dose": "5 mg", "confidence": 0.9},
        {"name": "Metformin", "dose": "500 mg", "confidence": 0.3},
    ], labs=[{"test": "Hb", "value": None, "confidence": 0.9}])
    r = upload(new_sid()).json()
    meds = r["medications"]
    assert meds[1]["name"] is None and meds[1]["uncertain"] is True
    assert meds[2]["uncertain"] is True  # low confidence
    assert r["labs"][0]["value"] is None and r["labs"][0]["uncertain"] is True
    assert r["warnings"]


def test_llm_unavailable_still_stores_image():
    sid = new_sid()  # conftest: no LLM keys, so LLMUnavailable
    r = upload(sid).json()
    assert r["medications"] == [] and r["warnings"]
    assert client.get(r["image_url"]).content == PNG


def test_upload_validation():
    sid = new_sid()
    assert upload(sid, mime="text/plain").status_code == 400
    assert upload("nope").status_code == 404
    big = b"0" * (10 * 1024 * 1024 + 5)
    assert upload(sid, content=big).status_code == 413


def test_corrections_audit_and_verified(monkeypatch):
    mock_extraction(monkeypatch, **LABS, )
    sid = new_sid()
    doc = upload(sid).json()
    body = {"corrections": [{"path": "labs[2].value", "old": "5", "new": "9"},
                            {"path": "labs[0].value", "old": "8.2", "new": "5.0"}]}
    r = client.put(f"/api/documents/{doc['doc_id']}", json=body)
    assert r.status_code == 200 and r.json()["applied"][0]["timestamp"].endswith("Z")
    from app.db import get_conn
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM corrections WHERE document_id=?", (doc["doc_id"],)).fetchall()
    assert len(rows) == 2 and rows[0]["by"] == "doctor"
    from app.services.ocr_service import list_documents
    labs = list_documents(sid)[0]["extracted"]["labs"]
    assert labs[0]["verified"] is True and labs[0]["abnormal"] == "normal"


def test_list_session_documents(monkeypatch):
    mock_extraction(monkeypatch, **LABS)
    sid = new_sid()
    d1 = upload(sid).json()
    d2 = upload(sid).json()
    r = client.get("/api/documents", params={"session_id": sid})
    assert r.status_code == 200
    docs = r.json()["documents"]
    assert {d["doc_id"] for d in docs} == {d1["doc_id"], d2["doc_id"]}
    by_id = {d["doc_id"]: d for d in docs}
    assert by_id[d1["doc_id"]]["image_url"] == f"/api/documents/{d1['doc_id']}/image"
    assert by_id[d1["doc_id"]]["labs"][0]["test"] == "HbA1c"  # full /api/ocr shape
    assert client.get("/api/documents", params={"session_id": "nope"}).status_code == 404


def test_demo_stub_returns_canned_docs(monkeypatch):
    from app.services import ocr_service as ocr
    monkeypatch.setattr(ocr, "STUB_DELAY_S", 0)
    monkeypatch.setattr(ocr.get_settings(), "ocr_demo_stub", True)
    sid = new_sid()
    lab = client.post("/api/ocr", data={"session_id": sid},
                      files={"file": ("ravi_lab_report.png", PNG, "image/png")}).json()
    assert lab["doc_type"] == "lab_report" and lab["doc_date"] == "2026-03-14"
    flags = {l["test"]: l["abnormal"] for l in lab["labs"]}
    assert flags["Hemoglobin"] == "low" and flags["Glycated Haemoglobin, HbA1c"] == "high"
    rx = client.post("/api/ocr", data={"session_id": sid},
                     files={"file": ("scan.png", PNG, "image/png")}).json()
    assert rx["doc_type"] == "prescription" and rx["medications"][0]["name"] == "Metformin"


def test_bad_correction_path_422(monkeypatch):
    mock_extraction(monkeypatch, **LABS)
    doc = upload(new_sid()).json()
    for path in ("labs[9].value", "labs[0].abnormal", "foo"):
        r = client.put(f"/api/documents/{doc['doc_id']}",
                       json={"corrections": [{"path": path, "old": None, "new": "1"}]})
        assert r.status_code == 422
    assert client.put("/api/documents/zzz", json={"corrections": []}).status_code == 404


def test_withdrawal_deletes_image(monkeypatch):
    sid = new_sid()
    doc = upload(sid).json()
    assert client.delete(f"/api/session/{sid}").json()["deleted"]["images"] == 1
    assert client.get(doc["image_url"]).status_code == 404


@pytest.mark.parametrize("value,rng,expected", [
    ("8.2", "4.0-5.6", "high"), ("3", "4–5.6", "low"), ("150", "< 200", "normal"),
    ("250", "<200", "high"), ("30", "> 40", "low"), ("x", "4-5", "unknown"), ("5", None, "unknown")])
def test_classify(value, rng, expected):
    assert lab_ranges.classify(value, rng) == expected
