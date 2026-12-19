"""Red-flag rules, negation handling, LLM double-check, severity escalation and the alert lifecycle."""
import asyncio
import json

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.models import TriageResult
from app.services import alerts_bus, llm, redflags

client = TestClient(app)


def triage(text, lang="en"):
    return client.post("/api/triage", json={"text": text, "lang": lang}).json()


@pytest.mark.parametrize("text,lang,code", [
    ("severe chest pain", "en", "chest_pain"),
    ("seene mein dard", "hi", "chest_pain"),
    ("सीने में दर्द", "hi", "chest_pain"),
    ("ఛాతీ నొప్పి", "te", "chest_pain"),
    ("chaathi noppi", "te", "chest_pain"),
    ("நெஞ்சு வலி", "ta", "chest_pain"),
    ("nenju vali", "ta", "chest_pain"),
    ("I can't breathe", "en", "breathlessness"),
    ("I cannot breathe properly", "en", "breathlessness"),
    ("saans nahi aa rahi", "hi", "breathlessness"),
    ("ఊపిరి ఆడటం లేదు", "te", "breathlessness"),
    ("மூச்சு திணறல்", "ta", "breathlessness"),
    ("face drooping and slurred speech", "en", "stroke_fast"),
    ("chehra tedha", "hi", "stroke_fast"),
    ("చేయి బలహీనం", "te", "stroke_fast"),
    ("முகம் கோணல்", "ta", "stroke_fast"),
    ("he is unconscious", "en", "unconscious"),
    ("behosh", "hi", "unconscious"),
    ("స్పృహ తప్పింది", "te", "unconscious"),
    ("மயக்கம்", "ta", "unconscious"),
    ("bleeding heavily", "en", "heavy_bleeding"),
    ("khoon beh raha hai", "hi", "heavy_bleeding"),
    ("రక్తస్రావం", "te", "heavy_bleeding"),
    ("இரத்தப்போக்கு", "ta", "heavy_bleeding"),
    ("seizure", "en", "seizure"),
    ("daura", "hi", "seizure"),
    ("ఫిట్స్", "te", "seizure"),
    ("வலிப்பு", "ta", "seizure"),
    ("I want to die", "en", "self_harm"),
    ("marna chahta hoon", "hi", "self_harm"),
    ("ఆత్మహత్య", "te", "self_harm"),
    ("தற்கொலை", "ta", "self_harm"),
    ("mujhe bahut severe chest pain ho raha hai", "hi", "chest_pain"),
    ("seene mein dard hai saans nahi aa rahi", "hi", "chest_pain"),
    ("No, I can't breathe", "en", "breathlessness"),
])
def test_positive_phrases_fire_emergency(text, lang, code):
    r = triage(text, lang)
    assert r["level"] == "emergency" and r["red_flag"] is True
    assert code in [x["code"] for x in r["reasons"]]
    assert r["source"] == "rules"


@pytest.mark.parametrize("text", [
    "blood test", "khoon ki jaanch", "no chest pain now", "ab seene mein dard nahi",
    "headache since yesterday", "I had chest pain last month, fine now", "mild cough and cold",
    "I do not have chest pain", "chaathi noppi ledu", "", "hello",
])
def test_negatives_do_not_fire(text):
    r = triage(text)
    assert r["level"] == "none" and r["red_flag"] is False and r["reasons"] == []


def test_negated_one_symptom_still_fires_the_other():
    r = triage("no chest pain but I cannot breathe")
    assert [x["code"] for x in r["reasons"]] == ["breathlessness"]


def test_current_chest_pain_after_a_past_one_still_fires():
    assert triage("chest pain since last week")["level"] == "emergency"


def test_self_harm_reason_and_local_label():
    r = triage("आत्महत्या", "hi")
    assert r["reasons"][0]["code"] == "self_harm" and r["reasons"][0]["label_local"] == "आत्महत्या के विचार"


def test_normalise_nfc_and_punctuation():
    assert redflags.normalise("  Can’t   BREATHE!! ") == "cant breathe"
    assert redflags.normalise("ढ\u093c") == redflags.normalise("\u095d")


def test_severity_nine_on_stomach_pain_is_urgent():
    r = triage("stomach pain, severity 9")
    assert r["level"] == "urgent" and r["red_flag"] is True
    assert triage("stomach pain, severity 6")["level"] == "none"
    assert triage("my leg itches 9/10")["level"] == "none"


def test_llm_adds_reasons_but_never_removes_rule_hits(monkeypatch):
    monkeypatch.setattr(llm, "generate_json", lambda p, s, images=None: s(
        level="emergency", reasons=[{"code": "other_emergency"}]))
    r = redflags.triage_text("my father is not moving at all", "en")
    assert r.level == "emergency" and r.source == "llm" and r.reasons[0].code == "other_emergency"
    # a rule hit survives an LLM that says "none"
    monkeypatch.setattr(llm, "generate_json", lambda p, s, images=None: s(level="none", reasons=[]))
    r = redflags.triage_text("chest pain", "en")
    assert r.level == "emergency" and r.reasons[0].code == "chest_pain"


def test_llm_adding_to_rule_hit_marks_rules_plus_llm(monkeypatch):
    monkeypatch.setattr(llm, "generate_json", lambda p, s, images=None: s(
        level="urgent", reasons=[{"code": "stroke_fast"}]))
    r = redflags.triage_text("head hurts, the doctor said watch out for chest pain no", "en")
    assert r.source in ("rules+llm", "llm", "rules")


def test_llm_failure_falls_back_to_rules(monkeypatch):
    def boom(*a, **k):
        raise llm.LLMUnavailable("x")

    monkeypatch.setattr(llm, "generate_json", boom)
    assert triage("saans nahi aa rahi", "hi")["level"] == "emergency"


# --- intake integration + alert lifecycle --------------------------------------------------
def start(kiosk="03", name="Lakshmi Devi"):
    sid = client.post("/api/session", json={"kiosk_id": kiosk}).json()["session_id"]
    client.post("/api/intake/next", json={"session_id": sid, "lang": "hi", "question_id": "name",
                                          "answer_text": name, "input_mode": "text"})
    return sid


def say(sid, text, qid="chief_complaint", lang="hi"):
    return client.post("/api/intake/next", json={"session_id": sid, "lang": lang, "question_id": qid,
                                                 "answer_text": text, "input_mode": "voice"}).json()


def test_emergency_answer_creates_alert_and_returns_red_flag():
    sid = start()
    r = say(sid, "severe chest pain and I cannot breathe properly")
    assert r["red_flag"]["level"] == "emergency"
    assert {x["code"] for x in r["red_flag"]["reasons"]} == {"chest_pain", "breathlessness"}
    poll = client.get(f"/api/session/{sid}/alert").json()
    assert poll["status"] == "awaiting_ack" and poll["level"] == "emergency"


def test_repeated_emergency_answers_do_not_duplicate_alerts():
    sid = start()
    say(sid, "chest pain")
    say(sid, "chest pain again", qid="character")
    from app.db import get_conn
    with get_conn() as c:
        assert c.execute("SELECT COUNT(*) FROM alerts").fetchone()[0] == 1


def test_tap_on_chest_pain_icon_is_triaged():
    sid = start()
    r = client.post("/api/intake/next", json={"session_id": sid, "lang": "en",
                                              "question_id": "chief_complaint",
                                              "answer_value": "chest_pain", "input_mode": "tap"}).json()
    assert r["red_flag"]["level"] == "emergency"


def test_normal_answer_has_no_red_flag_and_no_alert():
    sid = start()
    assert say(sid, "headache since yesterday")["red_flag"] is None
    assert client.get(f"/api/session/{sid}/alert").json()["status"] == "none"


def test_severity_nine_on_abdominal_pain_raises_urgent_alert():
    sid = start()
    client.post("/api/intake/next", json={"session_id": sid, "lang": "en", "question_id": "chief_complaint",
                                          "answer_value": "stomach_pain", "input_mode": "tap"})
    r = client.post("/api/intake/next", json={"session_id": sid, "lang": "en", "question_id": "severity",
                                              "answer_value": 9, "input_mode": "tap"}).json()
    assert r["red_flag"]["level"] == "urgent"
    assert client.get(f"/api/session/{sid}/alert").json()["level"] == "urgent"
    # a later answer does not repeat the red flag
    r2 = say(sid, "none", qid="allergies", lang="en")
    assert r2["red_flag"] is None


def test_alert_lifecycle_and_events():
    sid = start()
    events = []

    async def run():
        queue = alerts_bus.subscribe()
        try:
            say(sid, "behosh")  # blocking call is fine: publish uses call_soon_threadsafe
            events.append(await asyncio.wait_for(queue.get(), 1))
            alert_id = events[0]["alert_id"]
            client.post(f"/api/alerts/{alert_id}/ack", json={"staff_name": "Nurse Priya"})
            events.append(await asyncio.wait_for(queue.get(), 1))
            client.post(f"/api/alerts/{alert_id}/resolve")
            events.append(await asyncio.wait_for(queue.get(), 1))
        finally:
            alerts_bus.unsubscribe(queue)

    asyncio.run(run())
    alert, ack, resolved = events
    assert alert["type"] == "alert" and alert["status"] == "awaiting_ack" and alert["token"].startswith("OPD-")
    assert alert["name"] == "Lakshmi Devi" and alert["kiosk_id"] == "03"
    assert alert["reasons"][0]["code"] == "unconscious"
    assert ack["type"] == "alert_update" and ack["status"] == "acknowledged" and ack["staff_name"] == "Nurse Priya"
    assert resolved["status"] == "resolved"
    assert client.get(f"/api/session/{sid}/alert").json()["status"] == "none"


def test_kiosk_sees_acknowledged_status():
    sid = start()
    say(sid, "seizure")
    aid = client.get(f"/api/session/{sid}/alert").json()["alert_id"]
    client.post(f"/api/alerts/{aid}/ack", json={"staff_name": "Priya"})
    poll = client.get(f"/api/session/{sid}/alert").json()
    assert poll["status"] == "acknowledged" and poll["staff_name"] == "Priya"


def test_ack_resolve_unknown_alert_404_and_session_404():
    assert client.post("/api/alerts/nope/ack", json={}).status_code == 404
    assert client.post("/api/alerts/nope/resolve").status_code == 404
    assert client.get("/api/session/nope/alert").status_code == 404


def test_sse_stream_sends_ping_then_events():
    async def run():
        gen = alerts_bus.event_stream(ping_seconds=0.05)
        first = await gen.__anext__()
        alerts_bus.publish({"type": "alert", "alert_id": "x"})
        got = []
        for _ in range(3):
            got.append(await gen.__anext__())
        await gen.aclose()
        return first, got

    first, got = asyncio.run(run())
    assert first == ": ping\n\n"
    assert any(g.startswith("data: ") and json.loads(g[6:])["alert_id"] == "x" for g in got)
