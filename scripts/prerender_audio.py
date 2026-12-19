#!/usr/bin/env python3
"""Pre-render fixed kiosk prompts to frontend/public/audio/{prompt_id}_{lang}.mp3.

Prompts: every backbone question (id = question id), the native language names ("language_name") and the
emergency instructions ("stay_here", "staff_coming"). Providers:
  elevenlabs  needs ELEVENLABS_API_KEY + ELEVEN_VOICE_ID (all four languages)
  chatterbox  local, Hindi and English only (lazy import, device "mps"); build-time tool, never at runtime

Usage: python scripts/prerender_audio.py --provider elevenlabs --lang en,hi,te,ta [--force] [--dry-run]
Existing files are kept unless --force. Telugu/Tamil texts below need a native-speaker check.
"""
import argparse
import asyncio
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Callable, Optional

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
OUT_DIR = ROOT / "frontend" / "public" / "audio"
ALL_LANGS = ("en", "hi", "te", "ta")
CHATTERBOX_LANGS = ("en", "hi")

# Native language names (spoken by the language cards) and emergency instructions.
LANGUAGE_NAME = {"en": "English", "hi": "हिन्दी", "te": "తెలుగు", "ta": "தமிழ்"}
EMERGENCY = {
    "stay_here": {
        "en": "Please stay here. Staff have been alerted and are coming to help you.",
        "hi": "कृपया यहीं रहिए। स्टाफ को सूचना दे दी गई है और वे आपकी मदद के लिए आ रहे हैं।",
        "te": "దయచేసి ఇక్కడే ఉండండి. సిబ్బందికి తెలియజేశాము, వారు మీకు సహాయం చేయడానికి వస్తున్నారు.",
        "ta": "தயவுசெய்து இங்கேயே இருங்கள். ஊழியர்களுக்கு தெரிவிக்கப்பட்டுள்ளது, அவர்கள் உங்களுக்கு உதவ வருகிறார்கள்.",
    },
    "staff_coming": {
        "en": "Staff is coming to you now.",
        "hi": "स्टाफ अभी आपके पास आ रहे हैं।",
        "te": "సిబ్బంది ఇప్పుడు మీ దగ్గరకు వస్తున్నారు.",
        "ta": "ஊழியர்கள் இப்போது உங்களிடம் வருகிறார்கள்.",
    },
}

Prompt = tuple[str, str, str]  # (prompt_id, lang, text)
Synth = Callable[[str, str], Optional[bytes]]  # (text, lang) -> mp3 bytes or None


def build_prompts(langs: list[str]) -> list[Prompt]:
    """All (prompt_id, lang, text) triples to render for the given languages."""
    from app.services.socrates import load_questions
    out: list[Prompt] = []
    for lang in langs:
        out += [(q["id"], lang, q[f"text_{lang}"]) for q in load_questions() if q.get(f"text_{lang}")]
        out.append(("language_name", lang, LANGUAGE_NAME[lang]))
        out += [(pid, lang, texts[lang]) for pid, texts in EMERGENCY.items()]
    return out


def render_all(prompts: list[Prompt], synth: Synth, out_dir: Path, force: bool = False) -> dict:
    """Render each prompt with `synth`; returns counts {written, skipped, failed}."""
    out_dir.mkdir(parents=True, exist_ok=True)
    counts = {"written": 0, "skipped": 0, "failed": 0}
    for pid, lang, text in prompts:
        target = out_dir / f"{pid}_{lang}.mp3"
        if target.exists() and not force:
            counts["skipped"] += 1
            continue
        audio = synth(text, lang)
        if audio:
            target.write_bytes(audio)
            counts["written"] += 1
        else:
            counts["failed"] += 1
            print(f"  failed: {target.name}", file=sys.stderr)
    return counts


def elevenlabs_synth() -> Synth:
    """Synthesizer backed by ElevenLabsProvider (keys and model IDs from env)."""
    from app.services.voice.elevenlabs import ElevenLabsProvider
    provider = ElevenLabsProvider()
    return lambda text, lang: asyncio.run(provider.synthesize(text, lang))


def chatterbox_synth() -> Synth:
    """Synthesizer backed by local Chatterbox multilingual TTS (en/hi only); WAV is converted with ffmpeg."""
    import torchaudio  # lazy: heavy, optional
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    model = ChatterboxMultilingualTTS.from_pretrained(device="mps")

    def synth(text: str, lang: str) -> Optional[bytes]:
        if lang not in CHATTERBOX_LANGS:
            return None
        wav = model.generate(text, language_id=lang)
        with tempfile.TemporaryDirectory() as tmp:
            wav_path, mp3_path = Path(tmp) / "a.wav", Path(tmp) / "a.mp3"
            torchaudio.save(str(wav_path), wav, model.sr)
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav_path), str(mp3_path)], check=True)
            return mp3_path.read_bytes()

    return synth


def parse_args(argv: Optional[list[str]] = None) -> argparse.Namespace:
    """Command-line options."""
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--provider", choices=["elevenlabs", "chatterbox"], required=True)
    p.add_argument("--lang", default=",".join(ALL_LANGS), help="comma list of en,hi,te,ta")
    p.add_argument("--out", type=Path, default=OUT_DIR)
    p.add_argument("--force", action="store_true", help="overwrite existing files")
    p.add_argument("--dry-run", action="store_true", help="list prompts without calling a provider")
    return p.parse_args(argv)


def main(argv: Optional[list[str]] = None) -> int:
    """Entry point."""
    args = parse_args(argv)
    langs = [l.strip() for l in args.lang.split(",") if l.strip()]
    if bad := [l for l in langs if l not in ALL_LANGS]:
        print(f"unknown language(s): {bad}", file=sys.stderr)
        return 2
    if args.provider == "chatterbox":
        langs = [l for l in langs if l in CHATTERBOX_LANGS]
        print("Chatterbox supports only en/hi; rendering:", ",".join(langs) or "nothing")
    prompts = build_prompts(langs)
    if args.dry_run:
        for pid, lang, text in prompts:
            print(f"{pid}_{lang}.mp3  {text}")
        return 0
    synth = elevenlabs_synth() if args.provider == "elevenlabs" else chatterbox_synth()
    counts = render_all(prompts, synth, args.out, args.force)
    print(counts)
    return 1 if counts["failed"] else 0


if __name__ == "__main__":
    sys.exit(main())
