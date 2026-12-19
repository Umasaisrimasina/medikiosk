"""Application settings, read from environment variables (never hardcode secrets)."""
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """All configuration comes from env vars or a git-ignored .env file."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    groq_api_key: str = ""
    groq_model: str = ""
    elevenlabs_api_key: str = ""
    eleven_voice_id: str = ""
    eleven_stt_model: str = "scribe_v1"
    eleven_tts_model: str = "eleven_multilingual_v2"
    demo_mode: bool = True
    database_url: str = "medikiosk.db"
    # Built SPA; default is <repo>/frontend/dist (also correct inside the Docker image).
    static_dir: str = str(Path(__file__).resolve().parents[2] / "frontend" / "dist")

    @property
    def llm_configured(self) -> bool:
        """True when a Gemini (or Groq fallback) key is present."""
        return bool(self.gemini_api_key or self.groq_api_key)

    @property
    def voice_configured(self) -> bool:
        """True when an ElevenLabs key is present."""
        return bool(self.elevenlabs_api_key)


@lru_cache
def get_settings() -> Settings:
    """Return the cached settings object."""
    return Settings()
