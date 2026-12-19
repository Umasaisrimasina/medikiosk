"""Shared helpers for the evaluation scripts: text normalising, WER, and updating docs/EVAL_RESULTS.md."""
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOC = ROOT / "docs" / "EVAL_RESULTS.md"
EVAL_DIR = ROOT / "backend" / "app" / "data" / "eval"


def normalise(text: str) -> str:
    """Lowercase, NFC, strip punctuation, collapse spaces (same idea as the red-flag matcher)."""
    t = unicodedata.normalize("NFC", text or "").lower()
    t = re.sub(r"[^\w\s]", " ", t)
    return re.sub(r"\s+", " ", t).strip()


def wer(reference: str, hypothesis: str) -> float:
    """Word error rate in percent: word-level edit distance / reference length."""
    ref, hyp = normalise(reference).split(), normalise(hypothesis).split()
    if not ref:
        return 0.0 if not hyp else 100.0
    prev = list(range(len(hyp) + 1))
    for i, r in enumerate(ref, 1):
        cur = [i]
        for j, h in enumerate(hyp, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (r != h)))
        prev = cur
    return round(100 * prev[-1] / len(ref), 1)


def pct(num: int, den: int) -> str:
    """'xx.x' percentage or 'n/a' when there is nothing to measure."""
    return f"{100 * num / den:.1f}" if den else "n/a"


def replace_table(markdown: str, heading_prefix: str, new_rows: list[str], header: list[str]) -> str:
    """Replace the first table under the heading starting with `heading_prefix` by header + new_rows."""
    lines = markdown.split("\n")
    start = next(i for i, l in enumerate(lines) if l.startswith(heading_prefix))
    first = next(i for i in range(start, len(lines)) if lines[i].startswith("|"))
    last = first
    while last + 1 < len(lines) and lines[last + 1].startswith("|"):
        last += 1
    return "\n".join(lines[:first] + header + new_rows + lines[last + 1:])


def note_line(markdown: str, heading_prefix: str, note: str) -> str:
    """Insert/replace an italic '_Run:_' status line right after the section heading."""
    lines = markdown.split("\n")
    start = next(i for i, l in enumerate(lines) if l.startswith(heading_prefix))
    if lines[start + 1].startswith("**Run status:**"):
        lines[start + 1] = note
    else:
        lines.insert(start + 1, note)
    return "\n".join(lines)


def write_section(heading_prefix: str, header: list[str], rows: list[str], status: str) -> None:
    """Update one section of docs/EVAL_RESULTS.md in place (other sections untouched)."""
    md = DOC.read_text(encoding="utf-8")
    md = replace_table(md, heading_prefix, rows, header)
    md = note_line(md, heading_prefix, status)
    DOC.write_text(md, encoding="utf-8")
