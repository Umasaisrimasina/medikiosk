"""Intake loop: triage the answer, store it (slot-filling), then return the next question."""
from typing import Optional

from fastapi import APIRouter

from ..models import IntakeNextRequest, IntakeNextResponse, TriageResult
from ..services import acknowledge, alerts_bus, followups, redflags, sessions, socrates

router = APIRouter(prefix="/api/intake", tags=["intake"])


def _triage_text(body: IntakeNextRequest) -> str:
    """Text to triage: the spoken/typed answer plus any string tap value (icon ids like chest_pain)."""
    parts = [body.answer_text or ""]
    value = body.answer_value
    if isinstance(value, str):
        parts.append(value)
    elif isinstance(value, list):
        parts.extend(str(v) for v in value)
    return " . ".join(p for p in parts if p)


def _severity_triage(session_id: str, lang: str, current: Optional[TriageResult]) -> Optional[TriageResult]:
    """After storing the answer: severity 9-10 on chest/abdomen/head pain escalates to urgent."""
    fields = sessions.get_fields(session_id)
    severity = fields.get("severity")
    if not isinstance(severity, int):
        return current
    context = " ".join(str(fields.get(k) or "") for k in ("complaint", "site"))
    base = current or TriageResult(red_flag=False, level="none")
    escalated = redflags.escalate_by_severity(base, severity, context)
    return escalated if escalated.red_flag else current


@router.post("/next", response_model=IntakeNextResponse)
def intake_next(body: IntakeNextRequest) -> IntakeNextResponse:
    """Triage the submitted answer FIRST, store it, then return the next applicable question."""
    sessions.get_session(body.session_id)
    sessions.set_lang(body.session_id, body.lang)
    text = _triage_text(body)
    triage = redflags.triage_text(text, body.lang) if text else None
    if triage and triage.red_flag:
        alerts_bus.raise_alert(body.session_id, triage)
    else:
        triage = None
    filled = socrates.process_answer(body.session_id, body.lang, body.question_id,
                                     body.answer_text, body.answer_value, body.input_mode)
    ack = _acknowledge(body)
    severity_touched = body.question_id == "severity" or "severity" in filled
    escalated = _severity_triage(body.session_id, body.lang, triage) if severity_touched else triage
    if escalated is not triage and escalated is not None:
        alerts_bus.raise_alert(body.session_id, escalated)
        triage = escalated
    fields = sessions.get_fields(body.session_id)
    nxt = socrates.next_question(fields)
    if nxt is None or nxt.get("group") == "ayush":  # backbone finished: at most 2 LLM follow-ups
        follow = followups.next_followup(body.session_id, body.lang, fields)
        if follow is not None:
            follow.filled_fields, follow.red_flag, follow.ack = filled, triage, ack
            return follow
    resp = socrates.build_response(nxt, fields, body.lang, filled)
    resp.red_flag = triage
    resp.ack = ack
    return resp


def _acknowledge(body: IntakeNextRequest) -> Optional[str]:
    """Warm acknowledgement of the just-submitted answer; None on the opening fetch (no answer)."""
    if body.question_id is None:
        return None
    asked = socrates.get_question(body.question_id)
    q_text = (asked.get(f"text_{body.lang}") or asked.get("text_en", "")) if asked else ""
    if body.answer_text:
        ans = body.answer_text
    elif isinstance(body.answer_value, list):
        ans = ", ".join(str(v) for v in body.answer_value)
    elif body.answer_value is not None:
        ans = str(body.answer_value)
    else:
        ans = ""
    return acknowledge.acknowledge(q_text, ans, body.lang) or None
