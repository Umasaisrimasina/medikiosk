"""prerender_audio.py with a mocked synthesizer (no network, writes only to a temp dir)."""
import importlib.util
import sys
from pathlib import Path

from app.services import audio_files

SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "prerender_audio.py"
spec = importlib.util.spec_from_file_location("prerender_audio", SCRIPT)
pre = importlib.util.module_from_spec(spec)
sys.modules["prerender_audio"] = pre
spec.loader.exec_module(pre)


def test_prompts_cover_questions_languages_and_emergency():
    ids = {p[0] for p in pre.build_prompts(["hi"])}
    assert {"name", "severity", "language_name", "stay_here", "staff_coming"} <= ids


def test_render_skips_existing_and_reports_failures(tmp_path):
    prompts = [("a", "en", "x"), ("b", "en", "y")]
    c = pre.render_all(prompts, lambda t, l: b"mp3" if t == "x" else None, tmp_path)
    assert c == {"written": 1, "skipped": 0, "failed": 1} and (tmp_path / "a_en.mp3").read_bytes() == b"mp3"
    again = pre.render_all(prompts, lambda t, l: b"new", tmp_path)
    assert again == {"written": 1, "skipped": 1, "failed": 0}
    assert (tmp_path / "a_en.mp3").read_bytes() == b"mp3"


def test_audio_url_only_when_file_exists(tmp_path, monkeypatch):
    monkeypatch.setattr(audio_files, "_DIRS", [tmp_path])
    assert audio_files.audio_url("stay_here", "hi") is None
    (tmp_path / "stay_here_hi.mp3").write_bytes(b"x")
    assert audio_files.audio_url("stay_here", "hi") == "/audio/stay_here_hi.mp3"
