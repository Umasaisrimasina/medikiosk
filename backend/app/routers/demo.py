"""Demo patient loader (STUB)."""

from fastapi import APIRouter, HTTPException

from ..models import DemoLoadOut

router = APIRouter(prefix="/api/demo", tags=["demo"])


@router.post("/load", response_model=DemoLoadOut)
def load_demo(patient: str = "routine") -> DemoLoadOut:
    """Load Ravi Kumar (routine) or Lakshmi Devi (emergency)."""
    if patient not in ("routine", "emergency"):
        raise HTTPException(status_code=400, detail="unknown patient")
    return DemoLoadOut(session_id="a3f1c0de-0000-4000-8000-000000000041")
