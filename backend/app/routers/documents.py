"""Document image + doctor corrections (STUB)."""
import base64

from fastapi import APIRouter, HTTPException, Response

from ..models import AppliedCorrection, DocumentUpdateIn, DocumentUpdateOut

router = APIRouter(prefix="/api/documents", tags=["documents"])

# 1x1 transparent PNG so the frontend gets a valid image from the stub.
_PIXEL = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
)


@router.get("/{doc_id}/image")
def document_image(doc_id: str) -> Response:
    """Return the original uploaded image (placeholder pixel)."""
    if not doc_id:
        raise HTTPException(status_code=404, detail="document not found")
    return Response(content=_PIXEL, media_type="image/png")


@router.put("/{doc_id}", response_model=DocumentUpdateOut)
def update_document(doc_id: str, body: DocumentUpdateIn) -> DocumentUpdateOut:
    """Apply doctor corrections; each is audit-logged and marked verified."""
    applied = [
        AppliedCorrection(path=c.path, old=c.old, new=c.new, timestamp="2026-12-19T10:42:03Z")
        for c in body.corrections
    ]
    return DocumentUpdateOut(ok=True, doc_id=doc_id, applied=applied)
