#!/usr/bin/env python3
"""OCR evaluation: field precision/recall of the extraction vs ground-truth JSON.

Input: backend/app/data/eval/ocr/ holds images (.jpg/.png/.webp) each with a same-name .json:
  {"medications":[{"name","dose","frequency"}], "labs":[{"test","value","unit","ref_range","abnormal"}]}
Items are matched by medicine name / test name (case-insensitive). Per field: TP = prediction equals truth,
FP = prediction present but wrong or unmatched, FN = truth missed, EXCEPT fields the model marked
`uncertain` (or null), which are not FN penalties and are counted separately as "flagged uncertain".
Usage: python scripts/eval_ocr.py [--write-doc]
"""
import argparse
import json
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from eval_common import EVAL_DIR, normalise, pct, write_section  # noqa: E402

OCR_DIR = EVAL_DIR / "ocr"
IMAGE_EXT = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}
FIELDS = [("Medicine — name", "medications", "name", "name"), ("Medicine — dose", "medications", "dose", "name"),
          ("Medicine — frequency (OD/BD/TDS)", "medications", "frequency", "name"),
          ("Lab — test", "labs", "test", "test"), ("Lab — value", "labs", "value", "test"),
          ("Lab — unit", "labs", "unit", "test"), ("Lab — reference range", "labs", "ref_range", "test"),
          ("Abnormal flag (high/low/normal)", "labs", "abnormal", "test")]
HEADER = ["| Field | True positives | False positives | False negatives | Precision | Recall |",
          "|---|---|---|---|---|---|"]


def same(a, b) -> bool:
    """Loose equality of two field values (normalised text)."""
    return normalise(str(a if a is not None else "")) == normalise(str(b if b is not None else ""))


def score_field(truth: list[dict], pred: list[dict], key: str, field: str) -> dict:
    """TP/FP/FN/uncertain counts for one field across the items of one document."""
    by_key = {normalise(str(p.get(key) or "")): p for p in pred}
    c = {"tp": 0, "fp": 0, "fn": 0, "uncertain": 0}
    matched = set()
    for t in truth:
        if t.get(field) in (None, ""):
            continue
        p = by_key.get(normalise(str(t.get(key) or "")))
        matched.add(normalise(str(t.get(key) or "")))
        if field == key and p is not None:
            c["tp"] += 1
        elif p is None:
            c["fn"] += 1
        elif p.get(field) in (None, "") and p.get("uncertain"):
            c["uncertain"] += 1
        elif same(p.get(field), t[field]):
            c["tp"] += 1
        else:
            c["fp"] += 1
            c["fn"] += 1
    if field == key:  # predicted items that are not in the truth
        c["fp"] += sum(1 for k, p in by_key.items() if k and k not in matched)
    return c


def score_doc(truth: dict, pred: dict) -> dict:
    """Per-field counts for one document."""
    return {name: score_field(truth.get(coll, []), pred.get(coll, []), key, field)
            for name, coll, field, key in FIELDS}


def summarise(per_doc: list[dict]) -> list[str]:
    """Markdown rows summed over documents."""
    total = defaultdict(lambda: defaultdict(int))
    for d in per_doc:
        for name, c in d.items():
            for k, v in c.items():
                total[name][k] += v
    rows = []
    for name, *_ in FIELDS:
        c = total[name]
        rows.append(f"| {name} | {c['tp']} | {c['fp']} | {c['fn']} | {pct(c['tp'], c['tp'] + c['fp'])} | "
                    f"{pct(c['tp'], c['tp'] + c['fn'])} |")
    return rows


def load_cases(folder: Path = OCR_DIR) -> list[tuple[Path, dict]]:
    """(image, ground truth) pairs found in the folder."""
    cases = []
    for img in sorted(folder.glob("*")):
        gt = img.with_suffix(".json")
        if img.suffix.lower() in IMAGE_EXT and gt.is_file():
            cases.append((img, json.loads(gt.read_text(encoding="utf-8"))))
    return cases


def main(argv=None) -> int:
    """Entry point."""
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--write-doc", action="store_true", help="update docs/EVAL_RESULTS.md section 2")
    args = p.parse_args(argv)
    cases = load_cases()
    if not cases:
        print(f"No image + ground-truth JSON pairs in {OCR_DIR}. Nothing measured.")
        return 0
    from app.services import ocr_service
    scored, uncertain = [], 0
    for img, truth in cases:
        ex = ocr_service.extract(img.read_bytes(), IMAGE_EXT[img.suffix.lower()])
        pred = ex.model_dump()
        if not (pred["medications"] or pred["labs"]):
            print(f"  nothing extracted from {img.name} (LLM unavailable or unreadable)", file=sys.stderr)
            continue
        scored.append(score_doc(truth, pred))
        uncertain += sum(1 for i in pred["medications"] + pred["labs"] if i.get("uncertain"))
    if not scored:
        print("No document produced output (is GEMINI_API_KEY set?). Nothing measured.")
        return 1
    table = summarise(scored)
    print("\n".join(HEADER + table))
    print(f"Items flagged uncertain: {uncertain}")
    if args.write_doc:
        status = (f"**Run status:** measured {len(scored)} of {len(cases)} documents; items flagged uncertain: "
                  f"{uncertain}.")
        write_section("## 2.", HEADER, table, status)
    return 0


if __name__ == "__main__":
    sys.exit(main())
