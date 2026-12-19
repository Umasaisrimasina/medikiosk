"""FHIR bundle building/validation and demo patient loading (no LLM, no network)."""
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services import fhir_builder

client = TestClient(app)


def load(patient):
    r = client.post(f"/api/demo/load?patient={patient}")
    assert r.status_code == 200
    return r.json()["session_id"]


def resources(bundle, kind):
    return [e["resource"] for e in bundle["entry"] if e["resource"]["resourceType"] == kind]


def test_routine_demo_bundle_is_valid_r4_with_expected_resources():
    sid = load("routine")
    bundle = client.get(f"/api/fhir/{sid}").json()
    assert bundle["type"] == "collection"
    assert fhir_builder.validate_bundle(bundle) == []
    assert client.get(f"/api/fhir/{sid}/validate").json() == {"valid": True, "errors": []}
    kinds = {e["resource"]["resourceType"] for e in bundle["entry"]}
    assert {"Patient", "Encounter", "Condition", "Observation", "MedicationStatement",
            "DocumentReference", "Consent"} <= kinds


def test_condition_is_provisional_pain_uses_loinc_and_abha_is_mock():
    bundle = client.get(f"/api/fhir/{load('routine')}").json()
    cond = resources(bundle, "Condition")[0]
    assert cond["verificationStatus"]["coding"][0]["code"] == "provisional"
    pain = [o for o in resources(bundle, "Observation") if "coding" in o["code"]][0]
    assert pain["code"]["coding"][0]["code"] == "72514-3" and pain["valueInteger"] == 7
    assert "mock" in resources(bundle, "Patient")[0]["identifier"][0]["type"]["text"].lower()


def test_labs_carry_values_interpretation_and_uncertain_dose_is_not_guessed():
    bundle = client.get(f"/api/fhir/{load('routine')}").json()
    labs = {o["code"]["text"]: o for o in resources(bundle, "Observation") if o["code"].get("text") in ("HbA1c", "Hemoglobin")}
    assert labs["HbA1c"]["valueQuantity"]["value"] == 8.2
    assert labs["HbA1c"]["interpretation"][0]["coding"][0]["code"] == "H"
    assert labs["Hemoglobin"]["interpretation"][0]["coding"][0]["code"] == "L"
    meds = {m["medicationCodeableConcept"]["text"]: m for m in resources(bundle, "MedicationStatement")}
    amlo = next(m for k, m in meds.items() if k.startswith("Amlodipine"))
    assert "Uncertain" in amlo["note"][0]["text"] and "5 mg" not in amlo["dosage"][0]["text"]


def test_emergency_demo_has_flags_and_a_raised_alert():
    sid = load("emergency")
    bundle = client.get(f"/api/fhir/{sid}").json()
    assert fhir_builder.validate_bundle(bundle) == []
    assert resources(bundle, "Flag")
    alert = client.get(f"/api/session/{sid}/alert").json()
    assert alert["status"] == "awaiting_ack" and alert["level"] == "emergency"
    queue = client.get("/api/queue").json()
    assert queue[0]["token"] == "OPD-042" and queue[0]["red_flag_level"] == "emergency"


def test_validation_fails_loudly_on_a_broken_bundle():
    bundle = client.get(f"/api/fhir/{load('routine')}").json()
    bundle["entry"][0]["resource"]["gender"] = "not-a-gender"
    bundle["entry"][1]["resource"].pop("status")
    errors = fhir_builder.validate_bundle(bundle)
    assert errors and any("gender" in e or "status" in e for e in errors)
    with pytest.raises(AssertionError):
        assert fhir_builder.validate_bundle(bundle) == []


def test_fhir_unknown_session_is_404():
    assert client.get("/api/fhir/nope").status_code == 404
    assert client.get("/api/fhir/nope/validate").status_code == 404


def test_reloading_a_demo_patient_replaces_the_previous_session():
    first, second = load("routine"), load("routine")
    assert first != second
    assert [q["token"] for q in client.get("/api/queue").json()].count("OPD-041") == 1
    assert client.get(f"/api/fhir/{first}").status_code == 404


def test_demo_summary_matches_the_documented_story():
    sid = load("routine")
    s = client.post(f"/api/summary/{sid}").json()
    assert s["patient"]["name"] == "Ravi Kumar" and s["patient"]["language"] == "te"
    assert s["abnormal_reports"] == ["HbA1c 8.2% (high)", "Hemoglobin 10.2 g/dL (low)"]
    assert s["past_history"] == ["Diabetes", "Hypertension"]
    assert client.get(f"/api/timeline/{sid}").json()["events"]


def test_unknown_demo_patient_is_400():
    assert client.post("/api/demo/load?patient=x").status_code == 400
