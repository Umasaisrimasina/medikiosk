"""Voice provider interface: lets ElevenLabs, the browser fallback or a future Bhashini provider plug in."""
from abc import ABC, abstractmethod
from typing import Optional


class VoiceProvider(ABC):
    """Speech-to-text and text-to-speech provider."""

    name: str = "none"

    @abstractmethod
    async def transcribe(self, audio: bytes, lang: str) -> Optional[str]:
        """Return the transcript, or None when unavailable."""

    @abstractmethod
    async def synthesize(self, text: str, lang: str) -> Optional[bytes]:
        """Return MP3 bytes, or None when unavailable."""
