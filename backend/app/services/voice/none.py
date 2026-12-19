"""NoneProvider: the frontend uses browser SpeechRecognition / speechSynthesis."""
from typing import Optional

from .base import VoiceProvider


class NoneProvider(VoiceProvider):
    """Provider that does nothing, so callers fall back to the browser."""

    name = "none"

    async def transcribe(self, audio: bytes, lang: str) -> Optional[str]:
        """No server-side STT."""
        return None

    async def synthesize(self, text: str, lang: str) -> Optional[bytes]:
        """No server-side TTS."""
        return None
