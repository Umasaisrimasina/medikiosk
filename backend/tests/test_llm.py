"""services/llm.py: validation, retry, fallback and LLMUnavailable (all calls mocked)."""
import pytest
from pydantic import BaseModel

from app.config import get_settings
from app.services import llm


class Out(BaseModel):
    answer: str


@pytest.fixture
def with_key(monkeypatch):
    monkeypatch.setattr(get_settings(), "gemini_api_key", "x")
    monkeypatch.setattr(get_settings(), "gemini_fallback_model", "")


def test_unconfigured_raises():
    with pytest.raises(llm.LLMUnavailable):
        llm.generate_json("hi", Out)


def test_valid_json_returns_model(with_key, monkeypatch):
    monkeypatch.setattr(llm, "_call_gemini", lambda *a: '{"answer": "ok"}')
    assert llm.generate_json("hi", Out).answer == "ok"


def test_retries_once_then_succeeds(with_key, monkeypatch):
    calls = []

    def flaky(*a):
        calls.append(1)
        if len(calls) == 1:
            raise TimeoutError("slow")
        return '{"answer": "ok"}'

    monkeypatch.setattr(llm, "_call_gemini", flaky)
    assert llm.generate_json("hi", Out).answer == "ok"
    assert len(calls) == 2


def test_invalid_output_raises_after_retry(with_key, monkeypatch):
    calls = []
    monkeypatch.setattr(llm, "_call_gemini", lambda *a: calls.append(1) or '{"wrong": 1}')
    with pytest.raises(llm.LLMUnavailable):
        llm.generate_json("hi", Out)
    assert len(calls) == 2


def test_groq_fallback_used_for_text(monkeypatch):
    s = get_settings()
    monkeypatch.setattr(s, "gemini_api_key", "x")
    monkeypatch.setattr(s, "gemini_fallback_model", "")
    monkeypatch.setattr(s, "groq_api_key", "g")
    monkeypatch.setattr(s, "groq_model", "m")
    monkeypatch.setattr(llm, "_call_gemini", lambda *a: (_ for _ in ()).throw(RuntimeError("down")))
    monkeypatch.setattr(llm, "_call_groq", lambda *a: '{"answer": "from groq"}')
    assert llm.generate_json("hi", Out).answer == "from groq"
