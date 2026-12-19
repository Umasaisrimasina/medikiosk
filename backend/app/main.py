"""MediKiosk FastAPI application: /api/* routers (and the SPA, see static serving)."""
from fastapi import FastAPI

from .config import get_settings
from .db import init_db
from .models import HealthOut
from .routers import (alerts, consent, demo, documents, fhir, intake, ocr, queue, session,
                      summary, timeline, triage, voice)

app = FastAPI(title="MediKiosk", version="0.1.0")

for module in (session, consent, intake, triage, ocr, documents, timeline, summary, fhir,
               queue, alerts, voice, demo):
    app.include_router(module.router)


@app.on_event("startup")
def _startup() -> None:
    """Create the SQLite tables."""
    init_db()


@app.get("/api/health", response_model=HealthOut)
def health() -> HealthOut:
    """Liveness plus which providers are configured."""
    s = get_settings()
    return HealthOut(ok=True, llm=s.llm_configured, voice=s.voice_configured)
