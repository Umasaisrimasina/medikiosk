"""Build and validate the FHIR R4 collection Bundle for one session.

Resources are plain dicts so each one is easy to read; `validate_bundle` checks the whole Bundle with the
fhir.resources R4 models. Codes (LOINC/SNOMED) are used only where confident: pain severity LOINC 72514-3.
ABHA is an ABDM-ready mock identifier and labelled as such.
"""
import re
import uuid

from fhir.resources.R4B.bundle import Bundle
from pydantic import ValidationError

from ..db import get_conn
from . import ocr_service, sessions
from .intake_view import as_list, chief_complaint_text, med_title, pretty
from .summary import _red_flags

LOINC = "http://loinc.org"
ABHA_SYSTEM = "https://example.org/abdm-ready-mock/abha"
NUMBER = re.compile(r"^-?\d+(\.\d+)?$")
INTERPRETATION = {"high": ("H", "High"), "low": ("L", "Low"), "normal": ("N", "Normal")}


def _rid(prefix: str, key: str) -> str:
    """Deterministic resource id so the same session always yields the same references."""
    return f"{prefix}-{key}"


def _ref(resource_type: str, rid: str) -> dict:
    """A relative FHIR reference."""
    return {"reference": f"{resource_type}/{rid}"}


def _patient(sid: str, session: dict, fields: dict) -> dict:
    """Patient with name, sex, a mock ABHA identifier, and the language of communication."""
    sex = {"M": "male", "F": "female", "O": "other"}.get(str(fields.get("sex")), "unknown")
    p = {"resourceType": "Patient", "id": _rid("pt", sid), "gender": sex,
         "identifier": [{"system": ABHA_SYSTEM, "value": f"MOCK-{session['token']}",
                         "type": {"text": "ABHA (ABDM-ready mock, not a real ABHA number)"}}],
         "communication": [{"language": {"coding": [{"system": "urn:ietf:bcp:47",
                                                     "code": session.get("lang") or "en"}]},
                            "preferred": True}]}
    if isinstance(fields.get("name"), str) and fields["name"].strip():
        p["name"] = [{"text": fields["name"].strip()}]
    if str(fields.get("age") or "").isdigit():
        p["extension"] = [{"url": "https://example.org/fhir/StructureDefinition/age-years",
                           "valueInteger": int(fields["age"])}]
    return p


def _encounter(sid: str, session: dict) -> dict:
    """Ambulatory OPD encounter; the queue token is its identifier."""
    return {"resourceType": "Encounter", "id": _rid("enc", sid), "status": "in-progress",
            "class": {"system": "http://terminology.hl7.org/CodeSystem/v3-ActCode", "code": "AMB",
                      "display": "ambulatory"},
            "identifier": [{"system": "https://example.org/opd-token", "value": session["token"]}],
            "subject": _ref("Patient", _rid("pt", sid)),
            "period": {"start": session["created_at"]}}


def _condition(sid: str, fields: dict) -> list[dict]:
    """Chief complaint as a provisional Condition."""
    text = chief_complaint_text(fields)
    if not text:
        return []
    return [{"resourceType": "Condition", "id": _rid("cond", sid),
             "clinicalStatus": {"coding": [{"system": "http://terminology.hl7.org/CodeSystem/condition-clinical",
                                            "code": "active"}]},
             "verificationStatus": {"coding": [{"system": "http://terminology.hl7.org/CodeSystem/condition-ver-status",
                                                "code": "provisional"}]},
             "code": {"text": text}, "subject": _ref("Patient", _rid("pt", sid)),
             "encounter": _ref("Encounter", _rid("enc", sid))}]


def _obs_base(sid: str, rid: str, code: dict) -> dict:
    """Common Observation skeleton."""
    return {"resourceType": "Observation", "id": rid, "status": "preliminary", "code": code,
            "subject": _ref("Patient", _rid("pt", sid)),
            "encounter": _ref("Encounter", _rid("enc", sid))}


def _pain_observation(sid: str, fields: dict) -> list[dict]:
    """Pain severity 0-10 (LOINC 72514-3)."""
    sev = fields.get("severity")
    if not str(sev or "").isdigit():
        return []
    obs = _obs_base(sid, _rid("pain", sid), {"coding": [{"system": LOINC, "code": "72514-3",
                    "display": "Pain severity - 0-10 verbal numeric rating [Score] - Reported"}]})
    obs["valueInteger"] = int(sev)
    return [obs]


def _lab_observation(sid: str, doc_id: str, i: int, lab: dict) -> dict:
    """One Observation per lab value; unreadable values carry dataAbsentReason, never a guess."""
    obs = _obs_base(sid, _rid("lab", f"{doc_id}-{i}"), {"text": lab["test"]})
    obs["category"] = [{"coding": [{"system": "http://terminology.hl7.org/CodeSystem/observation-category",
                                    "code": "laboratory"}]}]
    value = lab.get("value")
    if value is None:
        obs["dataAbsentReason"] = {"coding": [{"system": "http://terminology.hl7.org/CodeSystem/data-absent-reason",
                                               "code": "unknown"}]}
    elif NUMBER.match(str(value)):
        q = {"value": float(value)}
        if lab.get("unit"):
            q["unit"] = lab["unit"]
        obs["valueQuantity"] = q
    else:
        obs["valueString"] = str(value)
    if lab.get("abnormal") in INTERPRETATION:
        code, shown = INTERPRETATION[lab["abnormal"]]
        obs["interpretation"] = [{"coding": [{"system": "http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation",
                                              "code": code, "display": shown}]}]
    if lab.get("ref_range"):
        obs["referenceRange"] = [{"text": lab["ref_range"]}]
    if lab.get("uncertain") or lab.get("verified"):
        obs["note"] = [{"text": "Verified by clinician" if lab.get("verified")
                        else "Uncertain reading, needs clinician verification"}]
    return obs


def _note_observation(sid: str, notes: str) -> list[dict]:
    """Doctor's clinical observations as a free-text Observation."""
    if not notes.strip():
        return []
    obs = _obs_base(sid, _rid("notes", sid), {"text": "Clinical observations"})
    obs["valueString"] = notes.strip()
    return [obs]


def _medication(sid: str, doc_id: str, i: int, m: dict) -> dict:
    """MedicationStatement with verification status in a note; unreadable names stay unreadable."""
    status = "Verified by clinician" if m.get("verified") else (
        "Uncertain, needs clinician verification" if m.get("uncertain") else "Read from document, unverified")
    return {"resourceType": "MedicationStatement", "id": _rid("med", f"{doc_id}-{i}"), "status": "active",
            "medicationCodeableConcept": {"text": med_title(m)},
            "subject": _ref("Patient", _rid("pt", sid)),
            "note": [{"text": status}],
            "dosage": [{"text": " ".join(x for x in (m.get("dose"), m.get("frequency"),
                                                     m.get("duration")) if x) or "Not stated"}]}


def _spoken_medicine(sid: str, fields: dict) -> list[dict]:
    """Medicine the patient only named aloud (no document)."""
    spoken = fields.get("current_meds")
    if not isinstance(spoken, str) or spoken.strip().lower() in ("scan", "tell", "none", ""):
        return []
    return [_medication(sid, "spoken", 0, {"name": spoken.strip(), "uncertain": True})]


def _allergies(sid: str, fields: dict) -> list[dict]:
    """One AllergyIntolerance per reported allergy (unconfirmed: patient-reported)."""
    return [{"resourceType": "AllergyIntolerance", "id": _rid("alg", f"{sid}-{i}"),
             "verificationStatus": {"coding": [{"system": "http://terminology.hl7.org/CodeSystem/allergyintolerance-verification",
                                                "code": "unconfirmed"}]},
             "code": {"text": a}, "patient": _ref("Patient", _rid("pt", sid))}
            for i, a in enumerate(as_list(fields.get("allergies")))]


def _flags(sid: str) -> list[dict]:
    """One Flag per red-flag reason raised for the session."""
    return [{"resourceType": "Flag", "id": _rid("flag", f"{sid}-{i}"), "status": "active",
             "code": {"text": line}, "subject": _ref("Patient", _rid("pt", sid))}
            for i, line in enumerate(_red_flags(sid))]


def _consent(sid: str) -> list[dict]:
    """Consent resource from the stored consent record (none when absent)."""
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM consents WHERE session_id=? AND accepted=1 ORDER BY timestamp "
                           "DESC", (sid,)).fetchone()
    if row is None:
        return []
    return [{"resourceType": "Consent", "id": _rid("consent", row["id"]), "status": "active",
             "scope": {"coding": [{"system": "http://terminology.hl7.org/CodeSystem/consentscope",
                                   "code": "patient-privacy"}]},
             "category": [{"coding": [{"system": LOINC, "code": "59284-0"}]}],
             "patient": _ref("Patient", _rid("pt", sid)), "dateTime": row["timestamp"]}]


def _document_reference(sid: str, doc: dict) -> dict:
    """Metadata-only DocumentReference (the image itself is not embedded)."""
    ex = doc["extracted"]
    ref = {"resourceType": "DocumentReference", "id": _rid("doc", doc["id"]), "status": "current",
           "type": {"text": pretty(ex.get("doc_type") or "other")},
           "subject": _ref("Patient", _rid("pt", sid)),
           "content": [{"attachment": {"contentType": "image/*", "title": f"Scanned {ex.get('doc_type')}"}}]}
    if ex.get("doc_date"):
        ref["date"] = f"{ex['doc_date']}T00:00:00Z"
    return ref


def _document_resources(sid: str, docs: list[dict]) -> list[dict]:
    """Observations, medications and DocumentReferences for all scanned documents."""
    out: list[dict] = []
    for doc in docs:
        out.append(_document_reference(sid, doc))
        out += [_lab_observation(sid, doc["id"], i, lab) for i, lab in enumerate(doc["extracted"].get("labs", []))]
        out += [_medication(sid, doc["id"], i, m) for i, m in enumerate(doc["extracted"].get("medications", []))]
    return out


def _clinical_notes(sid: str) -> str:
    """Doctor-edited clinical observations from the saved summary, if any."""
    from .summary import _saved
    saved = _saved(sid)
    return saved.clinical_observations if saved else ""


def build_bundle(session_id: str) -> dict:
    """Assemble the collection Bundle for a session (raises 404 when the session is unknown)."""
    session = sessions.get_session(session_id)
    fields = sessions.get_fields(session_id)
    docs = ocr_service.list_documents(session_id)
    resources = [_patient(session_id, session, fields), _encounter(session_id, session),
                 *_condition(session_id, fields), *_pain_observation(session_id, fields),
                 *_document_resources(session_id, docs), *_spoken_medicine(session_id, fields),
                 *_allergies(session_id, fields), *_flags(session_id), *_consent(session_id),
                 *_note_observation(session_id, _clinical_notes(session_id))]
    return {"resourceType": "Bundle", "id": str(uuid.uuid5(uuid.NAMESPACE_URL, session_id)),
            "type": "collection", "timestamp": sessions.now_iso(),
            "entry": [{"fullUrl": f"{r['resourceType']}/{r['id']}", "resource": r}
                      for r in resources]}


def validate_bundle(bundle: dict) -> list[str]:
    """Validate with fhir.resources R4 models; returns a list of readable errors (empty = valid)."""
    try:
        Bundle.model_validate(bundle)
    except ValidationError as exc:
        return [f"{'.'.join(str(p) for p in e['loc'])}: {e['msg']}" for e in exc.errors()]
    return []
