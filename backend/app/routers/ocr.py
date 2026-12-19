"""Document OCR upload (STUB: returns a fixed sample extraction)."""
from fastapi import APIRouter, File, Form, UploadFile

from ..models import OcrLab, OcrMedication, OcrResult

router = APIRouter(prefix="/api", tags=["ocr"])


@router.post("/ocr", response_model=OcrResult)
async def ocr(session_id: str = Form(...), file: UploadFile = File(...)) -> OcrResult:
    """Extract a scanned document (placeholder data)."""
    return OcrResult(
        doc_id="d-7c210000",
        doc_type="prescription",
        doc_date="2026-11-02",
        prescriber="Dr. S. Rao",
        image_url="/api/documents/d-7c210000/image",
        medications=[
            OcrMedication(name="Metformin", dose="500 mg", frequency="BD", duration="30 days",
                          route="oral", confidence=0.82)
        ],
        labs=[
            OcrLab(test="HbA1c", value="8.2", unit="%", ref_range="4.0-5.6",
                   ref_range_source="report", abnormal="high", confidence=0.9)
        ],
        diagnoses=[],
        warnings=["Placeholder response: OCR is not implemented yet."],
    )
