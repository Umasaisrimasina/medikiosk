"""Document image + doctor corrections."""
from fastapi import APIRouter, Query
from fastapi.responses import FileResponse

from ..models import DocumentListOut, DocumentUpdateIn, DocumentUpdateOut, OcrResult
from ..services import documents
from ..services.ocr_service import MIME_BY_EXT, list_documents
from ..services.sessions import get_session

router = APIRouter(prefix="/api/documents", tags=["documents"])


@router.get("", response_model=DocumentListOut)
def session_documents(session_id: str = Query(...)) -> DocumentListOut:
    """All scanned documents of a session, each in the /api/ocr result shape (oldest first)."""
    get_session(session_id)
    docs = list_documents(session_id)
    return DocumentListOut(documents=[OcrResult.model_validate(d["extracted"]) for d in docs])


@router.get("/{doc_id}/image")
def document_image(doc_id: str) -> FileResponse:
    """Return the original uploaded image."""
    path = documents.image_file(doc_id)
    return FileResponse(path, media_type=MIME_BY_EXT.get(path.suffix, "application/octet-stream"))


@router.put("/{doc_id}", response_model=DocumentUpdateOut)
def update_document(doc_id: str, body: DocumentUpdateIn) -> DocumentUpdateOut:
    """Apply doctor corrections; each is audit-logged and marked verified."""
    applied = documents.apply_corrections(doc_id, body.corrections)
    return DocumentUpdateOut(ok=True, doc_id=doc_id, applied=applied)
