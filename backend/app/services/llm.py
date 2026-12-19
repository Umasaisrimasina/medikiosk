"""The ONLY place that calls an LLM (Gemini via google-genai, optional Groq fallback).

`generate_json(prompt, schema, images=None)` returns a validated Pydantic object. It asks for JSON mode,
uses a 20 s timeout, retries once, then tries the fallback model/provider and finally raises
`LLMUnavailable`. Callers must catch that and fall back to a deterministic path.
"""
import json
import logging
from typing import Optional, TypeVar

import httpx
from pydantic import BaseModel

from ..config import get_settings

log = logging.getLogger(__name__)

T = TypeVar("T", bound=BaseModel)
TIMEOUT_S = 20
RETRIES = 1  # one retry after the first attempt
GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"

# images are (bytes, mime_type) pairs
Image = tuple[bytes, str]


class LLMUnavailable(Exception):
    """Raised when no LLM is configured or every attempt failed or returned invalid output."""


def _call_gemini(model: str, prompt: str, schema: type[BaseModel],
                 images: Optional[list[Image]], timeout_s: int = TIMEOUT_S) -> str:
    """Call Gemini in JSON mode and return the raw JSON text."""
    from google import genai
    from google.genai import types

    client = genai.Client(
        api_key=get_settings().gemini_api_key,
        http_options=types.HttpOptions(timeout=timeout_s * 1000),
    )
    parts: list = [types.Part.from_bytes(data=d, mime_type=m) for d, m in (images or [])]
    parts.append(prompt)
    config = types.GenerateContentConfig(
        response_mime_type="application/json", response_schema=schema, temperature=0.1
    )
    resp = client.models.generate_content(model=model, contents=parts, config=config)
    return resp.text or ""


def _call_groq(prompt: str, schema: type[BaseModel], timeout_s: int = TIMEOUT_S) -> str:
    """Call Groq (OpenAI-compatible, text only) in JSON mode and return the raw JSON text."""
    s = get_settings()
    system = "Reply with a single JSON object matching this JSON schema: " + json.dumps(
        schema.model_json_schema())
    body = {
        "model": s.groq_model,
        "messages": [{"role": "system", "content": system}, {"role": "user", "content": prompt}],
        "response_format": {"type": "json_object"},
        "temperature": 0.1,
    }
    r = httpx.post(GROQ_URL, json=body, timeout=timeout_s,
                   headers={"Authorization": f"Bearer {s.groq_api_key}"})
    r.raise_for_status()
    return r.json()["choices"][0]["message"]["content"]


def _attempts(images: Optional[list[Image]]) -> list[tuple[str, str]]:
    """Ordered (provider, model) attempts for the current configuration."""
    s = get_settings()
    plan: list[tuple[str, str]] = []
    if s.gemini_api_key:
        plan.append(("gemini", s.gemini_model))
        if s.gemini_fallback_model and s.gemini_fallback_model != s.gemini_model:
            plan.append(("gemini", s.gemini_fallback_model))
    if s.groq_api_key and s.groq_model and not images:  # Groq path is text only
        plan.append(("groq", s.groq_model))
    return plan


def _run_once(provider: str, model: str, prompt: str, schema: type[T],
              images: Optional[list[Image]], timeout_s: int = TIMEOUT_S) -> T:
    """Make one call and validate the output against the schema."""
    raw = _call_gemini(model, prompt, schema, images, timeout_s) if provider == "gemini" \
        else _call_groq(prompt, schema, timeout_s)
    return schema.model_validate(json.loads(raw))


def generate_json(prompt: str, schema: type[T], images: Optional[list[Image]] = None,
                  *, timeout_s: int = TIMEOUT_S, retries: int = RETRIES) -> T:
    """Return `schema` populated by the LLM, or raise LLMUnavailable.

    Each configured (provider, model) gets 1 attempt plus `retries` more. Best-effort callers can
    pass a smaller `timeout_s`/`retries=0` so a slow or failing provider fails fast. Never logs the
    prompt.
    """
    plan = _attempts(images)
    if not plan:
        raise LLMUnavailable("no LLM configured")
    for provider, model in plan:
        for attempt in range(retries + 1):
            try:
                return _run_once(provider, model, prompt, schema, images, timeout_s)
            except Exception as exc:  # noqa: BLE001 - any failure means "try the next option"
                # Include the HTTP status/message so a key/quota issue (403/429) is distinguishable
                # from a transient provider outage (500/503). Never logs the prompt.
                code = getattr(exc, "code", None) or getattr(exc, "status_code", None)
                log.warning("llm %s/%s attempt %d failed: %s %s %s", provider, model, attempt + 1,
                            type(exc).__name__, code or "", str(exc)[:200])
    raise LLMUnavailable("all LLM attempts failed")
