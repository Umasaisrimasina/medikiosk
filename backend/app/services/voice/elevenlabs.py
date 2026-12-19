"""ElevenLabsProvider (Scribe STT + TTS). Placeholder: implemented in Step 1."""
from typing import Optional

from .base import VoiceProvider


class ElevenLabsProvider(VoiceProvider):
    """ElevenLabs speech provider; model IDs come from env."""

    name = "elevenlabs"

    async def transcribe(self, audio: bytes, lang: str) -> Optional[str]:
        """Not implemented yet."""
        raise NotImplementedError

    async def synthesize(self, text: str, lang: str) -> Optional[bytes]:
        """Not implemented yet."""
        raise NotImplementedError
