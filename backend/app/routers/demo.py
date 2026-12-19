"""Demo patient loader (docs/API.md)."""
from fastapi import APIRouter, HTTPException

from ..models import DemoLoadOut
from ..services import demo

router = APIRouter(prefix="/api/demo", tags=["demo"])


@router.post("/load", response_model=DemoLoadOut)
def load_demo(patient: str = "routine") -> DemoLoadOut:
    """Load Ravi Kumar (routine) or Lakshmi Devi (emergency) into a fresh, fully populated session."""
    sid = demo.load(patient)
    if sid is None:
        raise HTTPException(status_code=400, detail="unknown patient")
    return DemoLoadOut(session_id=sid)
