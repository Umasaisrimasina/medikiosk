"""Adaptive follow-ups: validator, max 2, repeat-until-answered, and no-LLM fallback."""
from fastapi.testclient import TestClient

from app.main import app
from app.services import followups, llm, sessions

client = TestClient(app)

BACKBONE = [("name", {"answer_text": "Ravi", "input_mode": "text"}), ("age", {"answer_value": 52}),
            ("sex", {"answer_value": "M"}), ("chief_complaint", {"answer_value": "headache"}),
            ("site", {"answer_value": "head_front"}), ("onset", {"answer_value": "today"}),
            ("character", {"answer_value": "dull"}), ("radiation", {"answer_value": "no"}),
            ("associations", {"answer_value": ["nausea"]}), ("time_course", {"answer_value": "constant"}),
            ("exacerbating_relieving", {"answer_text": "none", "input_mode": "text"}),
            ("severity", {"answer_value": 4}), ("allergies", {"answer_text": "none", "input_mode": "text"}),
            ("current_meds", {"answer_text": "none", "input_mode": "text"}),
            ("past_history", {"answer_value": ["none"]}), ("ayush_mode", {"answer_value": "no"})]


def nxt(sid, **kw):
    return client.post("/api/intake/next", json={"session_id": sid, "lang": "en", **kw}).json()


def finish_backbone(sid):
    """Answer the backbone; return the response after the last answer."""
    r = nxt(sid)
    for qid, kw in BACKBONE:
        assert r["question_id"] == qid, r
        r = nxt(sid, question_id=qid, **kw)
    return r


def test_validator_accepts_plain_question_rejects_advice():
    assert followups.is_valid_question("Do you have any vomiting or fever?")
    assert not followups.is_valid_question("You should take a tablet. Do you have fever?")
    assert not followups.is_valid_question("Is it appendicitis?")
    assert not followups.is_valid_question("Fever? Vomiting?")
    assert not followups.is_valid_question("Tell me more")


def test_no_llm_finishes_without_followup():
    sid = client.post("/api/session").json()["session_id"]
    assert finish_backbone(sid)["done"] is True


def test_at_most_two_followups_in_order(monkeypatch):
    qs = iter(["Any vomiting?", "Any fever?", "Any cough?"])
    monkeypatch.setattr(llm, "generate_json", lambda p, schema, images=None: (
        schema(question=next(qs), input_type="yes_no") if schema is followups.FollowupQuestion
        else schema()))
    sid = client.post("/api/session").json()["session_id"]
    r = finish_backbone(sid)
    assert r["is_followup"] and r["question_id"] == "followup_1" and r["question_text"] == "Any vomiting?"
    assert [o["value"] for o in r["options"]] == ["yes", "no"] and r["question_audio_url"] is None
    again = nxt(sid)  # unanswered: same question, no new LLM call
    assert again["question_text"] == "Any vomiting?"
    r = nxt(sid, question_id="followup_1", answer_value="yes")
    assert r["question_id"] == "followup_2" and r["question_text"] == "Any fever?"
    r = nxt(sid, question_id="followup_2", answer_value="no")
    assert r["done"] is True and not r["is_followup"]
    assert sessions.get_fields(sid)["followup_1"] == "yes"


def test_invalid_llm_followup_is_dropped(monkeypatch):
    monkeypatch.setattr(llm, "generate_json", lambda p, schema, images=None: (
        schema(question="You should rest. Any fever?") if schema is followups.FollowupQuestion
        else schema()))
    sid = client.post("/api/session").json()["session_id"]
    assert finish_backbone(sid)["done"] is True
