"""Voice providers and /api/stt, /api/tts with ElevenLabs mocked (no network)."""
import asyncio

import httpx
from fastapi.testclient import TestClient

from app.config import get_settings
from app.main import app
from app.services.voice import get_provider
from app.services.voice.elevenlabs import ElevenLabsProvider
from app.services.voice.none import NoneProvider

client = TestClient(app)


def _env(monkeypatch, key="k", voice="v"):
    monkeypatch.setenv("ELEVENLABS_API_KEY", key)
    monkeypatch.setenv("ELEVEN_VOICE_ID", voice)
    get_settings.cache_clear()


def _provider(handler):
    return ElevenLabsProvider(httpx.AsyncClient(transport=httpx.MockTransport(handler)))


def test_provider_selection(monkeypatch):
    assert isinstance(get_provider(), NoneProvider)
    _env(monkeypatch)
    assert isinstance(get_provider(), ElevenLabsProvider)
    monkeypatch.setenv("ELEVENLABS_API_KEY", "")
    get_settings.cache_clear()


def test_stt_sends_env_model_and_language(monkeypatch):
    _env(monkeypatch)
    seen = {}

    def handler(req: httpx.Request):
        seen["body"] = req.content.decode("latin-1")
        seen["key"] = req.headers["xi-api-key"]
        return httpx.Response(200, json={"text": " naaku jwaram "})

    text = asyncio.run(_provider(handler).transcribe(b"audio", "te"))
    assert text == "naaku jwaram"
    assert "scribe_v3" in seen["body"] and 'name="language_code"' in seen["body"]
    assert seen["key"] == "k"
    monkeypatch.setenv("ELEVENLABS_API_KEY", "")
    get_settings.cache_clear()


def test_tts_uses_env_model(monkeypatch):
    _env(monkeypatch)
    seen = {}

    def handler(req: httpx.Request):
        seen["url"], seen["body"] = str(req.url), req.content
        return httpx.Response(200, content=b"MP3")

    assert asyncio.run(_provider(handler).synthesize("vanakkam", "ta")) == b"MP3"
    assert "/text-to-speech/v" in seen["url"] and b"eleven_v4_turbo" in seen["body"]
    monkeypatch.setenv("ELEVENLABS_API_KEY", "")
    get_settings.cache_clear()


def test_failures_return_none(monkeypatch):
    _env(monkeypatch)
    p = _provider(lambda req: httpx.Response(500))
    assert asyncio.run(p.transcribe(b"a", "en")) is None
    assert asyncio.run(p.synthesize("hi", "en")) is None
    monkeypatch.setenv("ELEVENLABS_API_KEY", "")
    get_settings.cache_clear()


def test_endpoints_fall_back_without_provider():
    r = client.post("/api/stt", data={"lang": "te"}, files={"file": ("a.webm", b"x", "audio/webm")})
    assert r.json() == {"text": "", "language_detected": None, "provider": "none"}
    assert client.post("/api/tts", json={"text": "hi", "lang": "en"}).status_code == 503
    assert client.post("/api/tts", json={"text": " ", "lang": "en"}).status_code == 400
    assert client.post("/api/stt", data={"lang": "en"},
                       files={"file": ("a.webm", b"", "audio/webm")}).status_code == 400


def test_endpoints_with_mock_provider(monkeypatch):
    from app.routers import voice

    class Fake(NoneProvider):
        async def transcribe(self, audio, lang):
            return "hello"

        async def synthesize(self, text, lang):
            return b"ID3"

    monkeypatch.setattr(voice, "get_provider", lambda: Fake())
    r = client.post("/api/stt", data={"lang": "en"}, files={"file": ("a.webm", b"x", "audio/webm")})
    assert r.json()["provider"] == "elevenlabs" and r.json()["text"] == "hello"
    t = client.post("/api/tts", json={"text": "hi", "lang": "en"})
    assert t.status_code == 200 and t.headers["content-type"] == "audio/mpeg"
