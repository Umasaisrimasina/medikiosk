"""Question bank and red-flag lexicon are complete in all four languages."""
import json
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "app" / "data"
LANGS = ["en", "hi", "te", "ta"]
GRID = {"fever", "headache", "vomiting", "breathing_difficulty", "chest_pain", "leg_pain",
        "cough", "injury", "cold", "stomach_pain", "dizziness", "other"}
SOCRATES_ORDER = ["site", "onset", "character", "radiation", "associations", "time_course",
                  "exacerbating_relieving", "severity"]


def _questions():
    return json.loads((DATA / "questions.json").read_text(encoding="utf-8"))["questions"]


def test_every_question_has_four_languages_and_icons():
    for q in _questions():
        for lang in LANGS:
            assert q[f"text_{lang}"].strip(), (q["id"], lang)
        for o in q["options"]:
            assert o["icon"], (q["id"], o["value"])
            for lang in LANGS:
                assert o[f"label_{lang}"].strip(), (q["id"], o["value"], lang)


def test_symptom_grid_has_the_twelve_symptoms():
    grid = next(q for q in _questions() if q["id"] == "chief_complaint")
    assert {o["value"] for o in grid["options"]} == GRID


def test_backbone_is_in_socrates_order():
    ids = [q["id"] for q in _questions() if q["group"] == "backbone"]
    positions = [ids.index(i) for i in SOCRATES_ORDER]
    assert positions == sorted(positions)
    assert ids.index("chief_complaint") < ids.index("site") < ids.index("allergies")


def test_ayush_questions_are_conditional():
    ayush = [q for q in _questions() if q["group"] == "ayush"]
    assert ayush and all(q["applies_if"]["field"] == "ayush_mode" for q in ayush)


def test_lexicon_covers_every_code_and_language():
    lex = json.loads((DATA / "redflag_lexicon.json").read_text(encoding="utf-8"))
    assert set(lex["codes"]) == {"chest_pain", "breathlessness", "stroke_fast", "unconscious",
                                 "heavy_bleeding", "seizure", "self_harm"}
    for code, entry in lex["codes"].items():
        for lang in LANGS:
            assert entry["phrases"][lang], (code, lang)
            assert entry["label"][lang], (code, lang)
