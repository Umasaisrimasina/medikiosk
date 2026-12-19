"""FHIR R4 export and validation (docs/API.md)."""
from fastapi import APIRouter

from ..models import FhirValidateOut
from ..services import fhir_builder

router = APIRouter(prefix="/api/fhir", tags=["fhir"])


@router.get("/{session_id}")
def get_bundle(session_id: str) -> dict:
    """Return the session's FHIR R4 collection Bundle."""
    return fhir_builder.build_bundle(session_id)


@router.get("/{session_id}/validate", response_model=FhirValidateOut)
def validate_bundle(session_id: str) -> FhirValidateOut:
    """Validate the Bundle with the fhir.resources R4 models."""
    errors = fhir_builder.validate_bundle(fhir_builder.build_bundle(session_id))
    return FhirValidateOut(valid=not errors, errors=errors)
