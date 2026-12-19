"""Document OCR upload: validates the file, runs vision extraction, stores image + result."""
from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from ..models import OcrResult
from ..services import ocr_service
from ..services.sessions import get_session

router = APIRouter(prefix="/api", tags=["ocr"])


@router.post("/ocr", response_model=OcrResult)
async def ocr(session_id: str = Form(...), file: UploadFile = File(...)) -> OcrResult:
    """Extract a scanned document; partial reads return 200 with warnings, never a guess."""
    get_session(session_id)
    mime = (file.content_type or "").lower()
    if mime not in ocr_service.ALLOWED_TYPES:
        raise HTTPException(status_code=400, detail="unsupported file type")
    data = await file.read(ocr_service.MAX_BYTES + 1)
    if len(data) > ocr_service.MAX_BYTES:
        raise HTTPException(status_code=413, detail="file too large")
    if not data:
        raise HTTPException(status_code=400, detail="unsupported file type")
    return ocr_service.process_upload(session_id, data, mime, file.filename)
