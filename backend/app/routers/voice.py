"""Speech endpoints (STUB: no provider, browser speech takes over)."""
from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from ..models import SttOut, TtsIn

router = APIRouter(prefix="/api", tags=["voice"])


@router.post("/stt", response_model=SttOut)
async def stt(file: UploadFile = File(...), lang: str = Form("en")) -> SttOut:
    """Speech-to-text; provider 'none' tells the frontend to use SpeechRecognition."""
    return SttOut(text="", language_detected=None, provider="none")


@router.post("/tts")
def tts(body: TtsIn):
    """Text-to-speech; 503 tells the frontend to use speechSynthesis."""
    if not body.text.strip():
        raise HTTPException(status_code=400, detail="empty text")
    raise HTTPException(status_code=503, detail="no voice provider")
