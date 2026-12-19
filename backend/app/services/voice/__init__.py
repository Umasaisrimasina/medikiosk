"""Voice providers. `get_provider()` picks ElevenLabs when a key is set, else the browser fallback."""
from ...config import get_settings
from .base import VoiceProvider
from .elevenlabs import ElevenLabsProvider
from .none import NoneProvider


def get_provider() -> VoiceProvider:
    """Return the configured provider (a future Bhashini provider plugs in here)."""
    if get_settings().voice_configured:
        return ElevenLabsProvider()
    return NoneProvider()
