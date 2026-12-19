"""Sessions, consent, withdrawal and the intake loop with slot-filling (LLM mocked)."""
import pytest
from fastapi.testclient import TestClient

from app.db import get_conn
from app.main import app
from app.services import llm, socrates

client = TestClient(app)


def new_session(kiosk="03"):
    return client.post("/api/session", json={"kiosk_id": kiosk}).json()


def nxt(sid, lang="en", **kw):
    return client.post("/api/intake/next", json={"session_id": sid, "lang": lang, **kw}).json()


def fake_llm(monkeypatch, **fields):
    """Make the LLM return a SlotFill with the given fields."""
    monkeypatch.setattr(llm, "generate_json",
                        lambda prompt, schema, images=None: schema(**fields))


def test_session_tokens_increment_and_kiosk_optional():
    a, b = new_session(), client.post("/api/session").json()
    assert a["token"].startswith("OPD-") and a["token"] != b["token"]


def test_consent_flow_and_404():
    sid = new_session()["session_id"]
    ok = client.post("/api/consent", json={"session_id": sid, "accepted": True, "lang": "hi"})
    assert ok.status_code == 200 and ok.json()["consent_id"].startswith("c-")
    assert client.post("/api/consent", json={"session_id": sid, "accepted": False,
                                             "lang": "hi"}).status_code == 400
    assert client.post("/api/consent", json={"session_id": "nope", "accepted": True,
                                             "lang": "hi"}).status_code == 404


def test_first_question_is_name_and_localised():
    sid = new_session()["session_id"]
    r = nxt(sid, lang="hi")
    assert r["question_id"] == "name" and r["question_text"] == "आपका नाम क्या है?"
    assert r["done"] is False and r["red_flag"] is None


def test_tap_flow_walks_backbone_in_order():
    sid = new_session()["session_id"]
    nxt(sid)
    nxt(sid, question_id="name", answer_text="Ravi", input_mode="text")
    nxt(sid, question_id="age", answer_value=52)
    r = nxt(sid, question_id="sex", answer_value="M")
    assert r["question_id"] == "chief_complaint" and len(r["options"]) == 12
    r = nxt(sid, question_id="chief_complaint", answer_value="stomach_pain")
    assert r["question_id"] == "site" and r["input_type"] == "body_map"


def test_question_includes_friendly_ack(monkeypatch):
    monkeypatch.setattr(llm, "generate_json",
                        lambda p, schema, images=None, **kw: schema(ack="Got it, thanks!"))
    sid = new_session()["session_id"]
    assert nxt(sid)["ack"] is None  # opening fetch: no answer to acknowledge
    r = nxt(sid, question_id="name", answer_value="Ravi")
    assert r["ack"] == "Got it, thanks!" and r["question_id"] == "age"


def test_ack_falls_back_to_localised_thanks_when_llm_down(monkeypatch):
    from app.services.acknowledge import FALLBACKS
    def boom(*a, **k):
        raise llm.LLMUnavailable("down")
    monkeypatch.setattr(llm, "generate_json", boom)
    sid = new_session()["session_id"]
    nxt(sid, lang="te")
    assert nxt(sid, lang="te", question_id="name", answer_value="Ravi")["ack"] in FALLBACKS["te"]


def test_name_answer_never_calls_the_llm(monkeypatch):
    # The first question must stay snappy on a cold instance: no LLM slot-fill on the name.
    def boom(*a, **k):
        raise AssertionError("LLM must not be called for the name question")
    monkeypatch.setattr(socrates, "llm_slot_fill", boom)
    sid = new_session()["session_id"]
    nxt(sid)
    r = nxt(sid, question_id="name", answer_text="Ramesh Kumar", input_mode="text")
    assert r["question_id"] == "age"  # flow advanced
    assert socrates.sessions.get_fields(sid)["name"] == "Ramesh Kumar"


def test_slot_filling_skips_filled_questions(monkeypatch):
    sid = new_session()["session_id"]
    for q, v in (("name", "Ravi"), ("age", 52), ("sex", "M")):
        nxt(sid, question_id=q, answer_value=v)
    fake_llm(monkeypatch, complaint="abdominal pain", onset="3 days", site="lower right abdomen")
    r = nxt(sid, question_id="chief_complaint", answer_text="lower right belly pain since 3 days",
            input_mode="voice")
    assert set(r["filled_fields"]) == {"complaint", "onset", "site"}
    assert r["question_id"] == "character"  # site and onset skipped


def test_code_mixed_answer_still_asks_site_and_character(monkeypatch):
    sid = new_session()["session_id"]
    for q, v in (("name", "Ravi"), ("age", 52), ("sex", "M")):
        nxt(sid, question_id=q, answer_value=v)
    fake_llm(monkeypatch, complaint="headache", onset="2 days", severity=8)
    r = nxt(sid, "te", question_id="chief_complaint",
            answer_text="Naaku two days nunchi severe headache undi", input_mode="voice")
    assert set(r["filled_fields"]) == {"complaint", "onset", "severity"}
    assert r["question_id"] == "site"


def test_severity_slot_fill_skips_severity_question(monkeypatch):
    sid = new_session()["session_id"]
    fake_llm(monkeypatch, complaint="abdominal pain", severity=7)
    nxt(sid, question_id="chief_complaint", answer_text="stomach pain 7 out of 10", input_mode="voice")
    fields = socrates.sessions.get_fields(sid)
    assert fields["severity"] == 7 and fields["complaint"] == "abdominal pain"


def test_without_llm_raw_text_is_stored_and_flow_continues():
    sid = new_session()["session_id"]
    r = nxt(sid, question_id="chief_complaint", answer_text="stomach pain for three days",
            input_mode="voice")
    assert r["filled_fields"] == [] and r["question_id"] == "name"  # backbone order continues
    assert socrates.sessions.get_fields(sid)["complaint"] == "stomach_pain"


def test_llm_error_never_crashes(monkeypatch):
    def boom(*a, **k):
        raise llm.LLMUnavailable("down")

    monkeypatch.setattr(llm, "generate_json", boom)
    sid = new_session()["session_id"]
    assert nxt(sid, question_id="name", answer_text="Ravi", input_mode="voice")["question_id"] == "age"


def test_spoken_choice_maps_to_option_without_llm():
    sid = new_session()["session_id"]
    nxt(sid, question_id="sex", answer_text="female", input_mode="voice")
    assert socrates.sessions.get_fields(sid)["sex"] == "F"


def test_applies_if_skips_radiation_for_fever_and_ayush_unless_opted_in():
    assert not socrates.applies(socrates.get_question("radiation"), {"complaint": "fever"})
    assert socrates.applies(socrates.get_question("radiation"), {"complaint": "chest_pain"})
    assert not socrates.applies(socrates.get_question("appetite"), {})
    assert socrates.applies(socrates.get_question("appetite"), {"ayush_mode": "yes"})


def test_required_question_cannot_be_skipped_but_optional_can():
    sid = new_session()["session_id"]
    assert nxt(sid, question_id="name")["question_id"] == "name"
    nxt(sid, question_id="site")  # optional: skipped
    assert "site" in socrates.sessions.get_fields(sid)


def test_done_after_all_answers():
    sid = new_session()["session_id"]
    answers = {"name": "A", "age": 30, "sex": "F", "chief_complaint": "cold", "site": None,
               "onset": "today", "character": "dull", "associations": ["none"], "time_course": "constant",
               "exacerbating_relieving": "x", "severity": 2, "allergies": "none", "current_meds": "none",
               "past_history": ["none"], "ayush_mode": "no"}
    r = nxt(sid)
    while not r["done"]:
        qid = r["question_id"]
        r = nxt(sid, question_id=qid, answer_value=answers.get(qid, "x"), answer_text=None)
    assert r["progress"] == 1.0


def test_withdrawal_deletes_everything():
    from app.config import get_settings
    s = new_session()
    sid = s["session_id"]
    client.post("/api/consent", json={"session_id": sid, "accepted": True, "lang": "en"})
    nxt(sid, question_id="name", answer_value="Ravi")
    img = socrates.sessions.storage_path(sid)
    img.mkdir(parents=True)
    (img / "d1.png").write_bytes(b"x")
    with get_conn() as c:
        c.execute("INSERT INTO documents (id, session_id) VALUES ('d1', ?)", (sid,))
    r = client.delete(f"/api/session/{sid}")
    assert r.json()["deleted"]["answers"] == 1 and r.json()["deleted"]["images"] == 1
    assert r.json()["deleted"]["documents"] == 1 and not img.exists()
    with get_conn() as c:
        for t in ("sessions", "answers", "documents", "consents"):
            assert c.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0] == 0
    assert client.delete(f"/api/session/{sid}").status_code == 404
    assert get_settings().storage_dir


def test_unknown_session_404():
    assert client.post("/api/intake/next", json={"session_id": "x", "lang": "en"}).status_code == 404
