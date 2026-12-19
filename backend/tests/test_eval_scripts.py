"""Evaluation scripts: WER maths, scoring, and doc table replacement (no audio, no network)."""
import importlib.util
import sys
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parents[2] / "scripts"
sys.path.insert(0, str(SCRIPTS))


def load(name):
    spec = importlib.util.spec_from_file_location(name, SCRIPTS / f"{name}.py")
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    return mod


common, asr, ocr = load("eval_common"), load("eval_asr"), load("eval_ocr")


def test_wer():
    assert common.wer("stomach pain for three days", "stomach pain for three days") == 0.0
    assert common.wer("a b c d", "a x c") == 50.0
    assert common.wer("", "") == 0.0


def test_asr_capture_and_summary():
    row = {"lang": "en", "condition": "noisy", "transcript": "pain for three days",
           "symptom": "pain", "duration": "three days", "medication": ""}
    s = asr.score_clip(row, "Pain, for 3 days")
    assert s["symptom"] is True and s["duration"] is False and "medication" not in s
    table = asr.summarise([(row, s)])
    assert table[1].startswith("| English | noisy | 1 |") and "not run" in table[0]


def test_ocr_scoring_respects_uncertain():
    truth = {"medications": [{"name": "Metformin", "dose": "500 mg", "frequency": "BD"},
                             {"name": "Amlodipine", "dose": "5 mg", "frequency": "OD"}]}
    pred = {"medications": [{"name": "Metformin", "dose": None, "uncertain": True, "frequency": "BD"},
                            {"name": "Amlodipine", "dose": "10 mg", "frequency": "OD"},
                            {"name": "Extra", "dose": "1 mg", "frequency": "OD"}], "labs": []}
    res = ocr.score_doc(truth, pred)
    assert res["Medicine — name"] == {"tp": 2, "fp": 1, "fn": 0, "uncertain": 0}
    assert res["Medicine — dose"] == {"tp": 0, "fp": 1, "fn": 1, "uncertain": 1}
    assert res["Medicine — frequency (OD/BD/TDS)"]["tp"] == 2


def test_replace_table_keeps_headings():
    md = "## 1. X\n*note*\n\n| a | b |\n|---|---|\n| TBD | TBD |\n\nNotes\n\n## 2. Y\n"
    out = common.replace_table(md, "## 1.", ["| 1 | 2 |"], ["| a | b |", "|---|---|"])
    assert "| TBD |" not in out and "| 1 | 2 |" in out and "## 2. Y" in out and "Notes" in out
