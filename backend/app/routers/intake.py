"""Intake loop: store the answer (slot-filling), then return the next question."""
from fastapi import APIRouter

from ..models import IntakeNextRequest, IntakeNextResponse
from ..services import sessions, socrates

router = APIRouter(prefix="/api/intake", tags=["intake"])


@router.post("/next", response_model=IntakeNextResponse)
def intake_next(body: IntakeNextRequest) -> IntakeNextResponse:
    """Process the submitted answer (if any) and return the next unanswered, applicable question."""
    sessions.get_session(body.session_id)
    sessions.set_lang(body.session_id, body.lang)
    filled = socrates.process_answer(body.session_id, body.lang, body.question_id,
                                     body.answer_text, body.answer_value, body.input_mode)
    fields = sessions.get_fields(body.session_id)
    return socrates.build_response(socrates.next_question(fields), fields, body.lang, filled)
