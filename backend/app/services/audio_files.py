"""Pre-rendered prompt audio lookup: returns a URL only when the mp3 file really exists."""
from pathlib import Path
from typing import Optional

_REPO = Path(__file__).resolve().parents[3]
_DIRS = [_REPO / "frontend" / "public" / "audio", _REPO / "frontend" / "dist" / "audio"]


def audio_url(prompt_id: str, lang: str) -> Optional[str]:
    """Return `/audio/{prompt_id}_{lang}.mp3` if the file exists, else None (browser TTS takes over)."""
    name = f"{prompt_id}_{lang}.mp3"
    if any((d / name).is_file() for d in _DIRS):
        return f"/audio/{name}"
    return None
