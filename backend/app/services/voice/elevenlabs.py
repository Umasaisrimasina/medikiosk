"""ElevenLabsProvider: Scribe speech-to-text and text-to-speech over the REST API.

Model IDs come from env (ELEVEN_STT_MODEL, ELEVEN_TTS_MODEL); the defaults list Telugu and Tamil
(ADR-17, checked against the ElevenLabs model docs). Every call has a 10 s timeout. Failures return
None so the caller falls back to the browser. Audio and text are never logged.
"""
import logging
from typing import Optional

import httpx

from ...config import get_settings
from .base import VoiceProvider

log = logging.getLogger(__name__)

BASE_URL = "https://api.elevenlabs.io/v1"
TIMEOUT_S = 10
# docs: language_code accepts ISO 639-1 codes, which equal our lang codes.
STT_LANGS = {"en", "hi", "te", "ta"}


class ElevenLabsProvider(VoiceProvider):
    """ElevenLabs speech provider; model IDs come from env."""

    name = "elevenlabs"

    def __init__(self, client: Optional[httpx.AsyncClient] = None) -> None:
        """Optionally inject an httpx client (used by tests)."""
        self._client = client

    def _headers(self) -> dict:
        """Auth header from env."""
        return {"xi-api-key": get_settings().elevenlabs_api_key}

    async def _post(self, url: str, **kwargs) -> httpx.Response:
        """POST with the shared timeout, using the injected client when present."""
        if self._client is not None:
            return await self._client.post(url, headers=self._headers(), timeout=TIMEOUT_S, **kwargs)
        async with httpx.AsyncClient() as client:
            return await client.post(url, headers=self._headers(), timeout=TIMEOUT_S, **kwargs)

    async def transcribe(self, audio: bytes, lang: str) -> Optional[str]:
        """Scribe transcript for the audio, or None on any failure."""
        s = get_settings()
        data = {"model_id": s.eleven_stt_model}
        if lang in STT_LANGS:
            data["language_code"] = lang
        try:
            r = await self._post(f"{BASE_URL}/speech-to-text", data=data,
                                 files={"file": ("audio.webm", audio, "application/octet-stream")})
            r.raise_for_status()
            return (r.json().get("text") or "").strip()
        except Exception as exc:  # noqa: BLE001 - STT must never block intake
            log.warning("elevenlabs stt failed: %s", type(exc).__name__)
            return None

    async def synthesize(self, text: str, lang: str) -> Optional[bytes]:
        """MP3 bytes for the text, or None on any failure."""
        s = get_settings()
        if not s.eleven_voice_id:
            return None
        body = {"text": text, "model_id": s.eleven_tts_model}
        if lang in STT_LANGS:
            body["language_code"] = lang
        try:
            r = await self._post(f"{BASE_URL}/text-to-speech/{s.eleven_voice_id}",
                                 params={"output_format": "mp3_44100_128"}, json=body)
            r.raise_for_status()
            return r.content or None
        except Exception as exc:  # noqa: BLE001 - TTS failure means browser TTS takes over
            log.warning("elevenlabs tts failed: %s", type(exc).__name__)
            return None
