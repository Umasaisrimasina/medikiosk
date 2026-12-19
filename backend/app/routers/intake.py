"""Intake loop (STUB: returns a fixed first question)."""
from fastapi import APIRouter

from ..models import IntakeNextRequest, IntakeNextResponse, IntakeOption

router = APIRouter(prefix="/api/intake", tags=["intake"])


@router.post("/next", response_model=IntakeNextResponse)
def intake_next(body: IntakeNextRequest) -> IntakeNextResponse:
    """Return the next question after triaging and slot-filling the answer."""
    return IntakeNextResponse(
        question_id="chief_complaint",
        field="chief_complaint",
        question_text="What is troubling you today?",
        question_audio_url=None,
        input_type="choice",
        options=[
            IntakeOption(value="fever", label="Fever", icon="thermometer"),
            IntakeOption(value="headache", label="Headache", icon="brain"),
        ],
        filled_fields=[],
        progress=0.1,
        done=False,
        red_flag=None,
    )
