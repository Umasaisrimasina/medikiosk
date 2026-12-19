#!/usr/bin/env python3
"""ASR evaluation: WER and symptom/duration/medication capture, clean vs noisy, per language.

Input:  backend/app/data/eval/asr/ground_truth.csv plus the audio files it names (same folder).
CSV columns: file, lang (en|hi|te|ta|mix), condition (clean|noisy), transcript, symptom, duration, medication
  (symptom/duration/medication = the exact word(s) expected in the transcript's own script; may be empty).
Capture % = expected word(s) present in the transcript (default), or in the slot-filled fields with
--slot-fill (needs an LLM key). Rows with no audio file, or no speech provider, are reported and skipped.
Usage: python scripts/eval_asr.py [--write-doc] [--slot-fill]
"""
import argparse
import asyncio
import csv
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from eval_common import EVAL_DIR, normalise, pct, wer, write_section  # noqa: E402

ASR_DIR = EVAL_DIR / "asr"
NAMES = {"en": "English", "hi": "Hindi", "te": "Telugu", "ta": "Tamil", "mix": "Code-mixed"}
ORDER = [("en", "clean"), ("en", "noisy"), ("hi", "clean"), ("hi", "noisy"), ("te", "clean"),
         ("te", "noisy"), ("ta", "clean"), ("ta", "noisy"), ("mix", "noisy")]
HEADER = ["| Language | Condition | Clips | WER % | Symptom capture % | Duration capture % | Medication capture % |",
          "|---|---|---|---|---|---|---|"]


def load_rows(folder: Path = ASR_DIR) -> list[dict]:
    """Ground-truth rows whose audio file exists."""
    csv_path = folder / "ground_truth.csv"
    if not csv_path.is_file():
        return []
    with csv_path.open(encoding="utf-8", newline="") as f:
        return [r for r in csv.DictReader(f) if (folder / r["file"]).is_file()]


def captured(expected: str, hypothesis: str) -> bool:
    """True when the expected word(s) appear in the (normalised) hypothesis."""
    return normalise(expected) in normalise(hypothesis)


def score_clip(row: dict, hypothesis: str, slot_text: str = "") -> dict:
    """WER plus capture hits for one clip; capture keys exist only when an expectation is given."""
    haystack = slot_text or hypothesis
    out = {"wer": wer(row["transcript"], hypothesis)}
    for key in ("symptom", "duration", "medication"):
        if (row.get(key) or "").strip():
            out[key] = captured(row[key], haystack)
    return out


def summarise(scored: list[tuple[dict, dict]]) -> list[str]:
    """Markdown table rows grouped by (language, condition) in the document's order."""
    groups = defaultdict(list)
    for row, s in scored:
        groups[(row["lang"], row["condition"])].append(s)
    rows = []
    for lang, cond in ORDER:
        items = groups.get((lang, cond), [])
        cells = [pct(sum(1 for i in items if k in i and i[k]), sum(1 for i in items if k in i))
                 for k in ("symptom", "duration", "medication")]
        avg = f"{sum(i['wer'] for i in items) / len(items):.1f}" if items else "not run"
        rows.append(f"| {NAMES[lang]} | {cond} | {len(items) or 'not run'} | {avg} | "
                    + " | ".join(c if items else "not run" for c in cells) + " |")
    return rows


async def run(rows: list[dict], slot_fill: bool, provider) -> list[tuple[dict, dict]]:
    """Transcribe every clip with the provider and score it."""
    scored = []
    for row in rows:
        audio = (ASR_DIR / row["file"]).read_bytes()
        lang = "en" if row["lang"] == "mix" else row["lang"]
        text = await provider.transcribe(audio, lang)
        if text is None:
            print(f"  no transcript: {row['file']}", file=sys.stderr)
            continue
        slot = ""
        if slot_fill:
            from app.services.socrates import llm_slot_fill
            slot = " ".join(str(v) for v in llm_slot_fill(text, ["complaint", "site", "onset"], "complaint").values())
            slot += " " + text  # medication has no slot field: look in the transcript
        scored.append((row, score_clip(row, text, slot)))
    return scored


def main(argv=None) -> int:
    """Entry point."""
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--write-doc", action="store_true", help="update docs/EVAL_RESULTS.md section 1")
    p.add_argument("--slot-fill", action="store_true")
    args = p.parse_args(argv)
    rows = load_rows()
    if not rows:
        print(f"No clips with ground truth found in {ASR_DIR} (need ground_truth.csv + audio). Nothing measured.")
        return 0
    from app.services.voice import get_provider
    provider = get_provider()
    if provider.name == "none":
        print("No speech provider configured (set ELEVENLABS_API_KEY). Nothing measured.")
        return 1
    scored = asyncio.run(run(rows, args.slot_fill, provider))
    table = summarise(scored)
    print("\n".join(HEADER + table))
    if args.write_doc:
        status = (f"**Run status:** measured {len(scored)} of {len(rows)} clips with provider `{provider.name}`; "
                  f"capture = {'slot-filled fields' if args.slot_fill else 'expected words found in transcript'}.")
        write_section("## 1.", HEADER, table, status)
    return 0


if __name__ == "__main__":
    sys.exit(main())
