"""FHIR R4 export + validation (STUB)."""
from fastapi import APIRouter

from ..models import FhirValidateOut

router = APIRouter(prefix="/api/fhir", tags=["fhir"])


@router.get("/{session_id}")
def get_bundle(session_id: str) -> dict:
    """Return a FHIR R4 Bundle (placeholder; real builder arrives in Step 1)."""
    return {
        "resourceType": "Bundle",
        "type": "collection",
        "entry": [
            {"resource": {"resourceType": "Encounter", "status": "finished",
                          "class": {"code": "AMB"}}},
        ],
    }


@router.get("/{session_id}/validate", response_model=FhirValidateOut)
def validate_bundle(session_id: str) -> FhirValidateOut:
    """Validate the bundle with fhir.resources (placeholder result)."""
    return FhirValidateOut(valid=True, errors=[])
