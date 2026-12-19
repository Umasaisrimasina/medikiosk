"""Speech endpoints. On any failure the frontend falls back to browser speech."""
from fastapi import APIRouter, File, Form, HTTPException, Response, UploadFile

from ..models import SttOut, TtsIn
from ..services.voice import get_provider

router = APIRouter(prefix="/api", tags=["voice"])

MAX_AUDIO_BYTES = 10 * 1024 * 1024


@router.post("/stt", response_model=SttOut)
async def stt(file: UploadFile = File(...), lang: str = Form("en")) -> SttOut:
    """Speech-to-text; provider 'none' tells the frontend to use SpeechRecognition."""
    audio = await file.read()
    if not audio or len(audio) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=400, detail="unsupported audio")
    provider = get_provider()
    text = await provider.transcribe(audio, lang)
    if text is None:
        return SttOut(text="", language_detected=None, provider="none")
    return SttOut(text=text, language_detected=lang, provider="elevenlabs")


@router.post("/tts")
async def tts(body: TtsIn) -> Response:
    """Text-to-speech; 503 tells the frontend to use speechSynthesis."""
    if not body.text.strip():
        raise HTTPException(status_code=400, detail="empty text")
    audio = await get_provider().synthesize(body.text, body.lang)
    if not audio:
        raise HTTPException(status_code=503, detail="no voice provider")
    return Response(content=audio, media_type="audio/mpeg")
