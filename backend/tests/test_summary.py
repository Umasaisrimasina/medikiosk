"""Summary generation (with and without LLM), edits/approval and queue ordering."""
from fastapi.testclient import TestClient

from app.main import app
from app.models import TriageReason, TriageResult
from app.services import alerts_bus, llm, sessions
from app.services.summary import SummaryLLM

client = TestClient(app)
PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 20


def make_patient(lang="te", **extra):
    sid = client.post("/api/session", json={"kiosk_id": "01"}).json()["session_id"]
    sessions.set_lang(sid, lang)
    answers = {"name": "Ravi Kumar", "age": 52, "sex": "M", "complaint": "stomach_pain",
               "site": "abdomen_lower_right", "onset": "1_3_days", "character": "cramping",
               "radiation": "no", "associations": ["nausea", "fever"], "time_course": "worsening",
               "severity": 7, "allergies": "none", "past_history": ["diabetes", "hypertension"],
               **extra}
    for f, v in answers.items():
        sessions.save_answer(sid, f, f, v, None, lang, "tap")
    sessions.save_answer(sid, "chief_complaint", "complaint", "stomach_pain",
                         "naaku moodu rojulaga kadupu noppi", lang, "voice")
    return sid


def scan(sid, monkeypatch):
    monkeypatch.setattr(llm, "generate_json", lambda p, schema, images=None: schema(
        doc_type="prescription", medications=[
            {"name": "Metformin", "dose": "500 mg", "frequency": "BD", "route": "oral", "confidence": 0.9},
            {"name": "Glimepiride", "dose": None, "confidence": 0.4}],
        labs=[{"test": "HbA1c", "value": "8.2", "unit": "%", "ref_range": "4.0-5.6", "confidence": 0.9},
              {"test": "Hemoglobin", "value": "10.2", "unit": "g/dL", "confidence": 0.9}]))
    return client.post("/api/ocr", data={"session_id": sid},
                       files={"file": ("a.png", PNG, "image/png")}).json()


def test_summary_without_llm_is_deterministic(monkeypatch):
    sid = make_patient()
    scan(sid, monkeypatch)
    monkeypatch.undo()  # no LLM now: generate() must use the template
    s = client.post(f"/api/summary/{sid}", json={}).json()
    assert s["patient"] == {"name": "Ravi Kumar", "age": 52, "sex": "M", "language": "te",
                            "token": s["patient"]["token"]}
    assert s["chief_complaint"] == "Stomach pain" and s["duration"] == "1-3 days"
    assert s["hpi_socrates"]["severity"] == "7/10" and s["hpi_socrates"]["radiation"] == "None"
    assert s["hpi_socrates"]["associations"] == "Nausea, Fever"
    assert s["past_history"] == ["Diabetes", "Hypertension"] and s["allergies"] == []
    assert s["abnormal_reports"] == ["HbA1c 8.2% (high)", "Hemoglobin 10.2 g/dL (low)"]
    assert [m["name"] for m in s["current_medications"]] == ["Metformin", "Glimepiride"]
    assert all(m["verified"] is False for m in s["current_medications"])
    assert s["current_medications"][1]["dose"] is None
    assert "52-year-old man" in s["narrative_en"]
    assert s["patient_quotes"] == [{"lang": "te", "text": "naaku moodu rojulaga kadupu noppi"}]
    assert s["review_status"] == "pending_physician" and s["disclaimer"].startswith("Assists intake")


def test_llm_narrative_used_and_advice_rejected(monkeypatch):
    sid = make_patient()
    monkeypatch.setattr(llm, "generate_json", lambda p, schema, images=None: SummaryLLM(
        narrative_en="52-year-old man with 3 days of lower right abdominal pain.", quote_indices=[0, 9]))
    s = client.post(f"/api/summary/{sid}", json={}).json()
    assert s["narrative_en"].startswith("52-year-old man with 3 days")
    assert len(s["patient_quotes"]) == 1
    monkeypatch.setattr(llm, "generate_json", lambda p, schema, images=None: SummaryLLM(
        narrative_en="Likely appendicitis, you should operate."))
    s = client.post(f"/api/summary/{sid}", json={}).json()
    assert "appendicitis" not in s["narrative_en"].lower()


def test_correction_marks_medicine_verified(monkeypatch):
    sid = make_patient()
    doc = scan(sid, monkeypatch)
    client.put(f"/api/documents/{doc['doc_id']}", json={"corrections": [
        {"path": "medications[1].dose", "old": None, "new": "2 mg"}]})
    monkeypatch.undo()
    meds = client.post(f"/api/summary/{sid}", json={}).json()["current_medications"]
    assert meds[1]["dose"] == "2 mg" and meds[1]["verified"] is True and meds[0]["verified"] is False


def test_edits_and_approval_persist_and_observations_survive_regenerate():
    sid = make_patient()
    s = client.post(f"/api/summary/{sid}", json={}).json()
    s["clinical_observations"], s["review_status"] = "Tender RIF", "approved"
    assert client.put(f"/api/summary/{sid}", json=s).json()["review_status"] == "approved"
    assert client.get("/api/queue").json()[0]["review_status"] == "approved"
    again = client.post(f"/api/summary/{sid}", json={}).json()
    assert again["clinical_observations"] == "Tender RIF"
    assert client.put(f"/api/summary/{sid}", json={"bad": 1}).status_code == 422
    assert client.put("/api/summary/nope", json=s).status_code == 404
    assert client.post("/api/summary/nope", json={}).status_code == 404


def test_ayush_block():
    sid = make_patient(ayush_mode="yes", height_cm=170, weight_kg=74, ahara_shakti="moderate",
                       prakriti_build="pitta", prakriti_heat="pitta", prakriti_sleep="vata")
    a = client.post(f"/api/summary/{sid}", json={}).json()["ayush"]
    assert a["vaya"] == "Madhyama (adult)" and a["pramana"]["bmi"] == 25.6
    assert a["prakriti_indicative"].startswith("Pitta-leaning (indicative")
    assert a["for_physician"] == ["sara", "samhanana", "sattva", "vikriti"]


def test_regenerate_keeps_physician_ayush_notes():
    sid = make_patient(ayush_mode="yes", height_cm=170, weight_kg=74)
    summary = client.post(f"/api/summary/{sid}", json={}).json()
    summary["ayush"]["for_physician"] = ["sara: Pravara", "sattva: Madhyama"]
    client.put(f"/api/summary/{sid}", json=summary)
    regenerated = client.post(f"/api/summary/{sid}", json={}).json()
    assert regenerated["ayush"]["for_physician"] == ["sara: Pravara", "sattva: Madhyama"]


def test_queue_orders_emergency_urgent_oldest():
    routine = make_patient()
    urgent = make_patient()
    emergency = make_patient()
    reason = TriageReason(code="chest_pain", label_en="Chest pain", label_local="x", matched="chest pain")
    alerts_bus.raise_alert(urgent, TriageResult(red_flag=True, level="urgent", reasons=[reason]))
    alerts_bus.raise_alert(emergency, TriageResult(red_flag=True, level="emergency", reasons=[reason]))
    rows = client.get("/api/queue").json()
    assert [r["session_id"] for r in rows] == [emergency, urgent, routine]
    assert rows[0]["red_flag_level"] == "emergency" and rows[0]["name"] == "Ravi Kumar"
    s = client.post(f"/api/summary/{emergency}", json={}).json()
    assert s["red_flags"] == ['Chest pain ("chest pain")']


def test_queue_empty_and_skips_untouched_sessions():
    assert client.get("/api/queue").json() == []
    client.post("/api/session", json={})
    assert client.get("/api/queue").json() == []
