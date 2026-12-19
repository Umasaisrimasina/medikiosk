"""MediKiosk FastAPI application: /api/* routers (and the SPA, see static serving)."""
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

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


def _mount_spa(static_dir: Path) -> None:
    """Serve the built SPA: real files from dist, anything else falls back to index.html.

    Unknown /api/* paths stay 404 JSON so API typos are not hidden behind the SPA.
    """
    index = static_dir / "index.html"
    if not index.is_file():
        return  # frontend not built (e.g. backend-only dev or tests)
    assets = static_dir / "assets"
    if assets.is_dir():
        app.mount("/assets", StaticFiles(directory=assets), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str) -> FileResponse:
        if path.startswith("api/"):
            raise HTTPException(status_code=404, detail="not found")
        candidate = (static_dir / path).resolve()
        if path and candidate.is_file() and static_dir.resolve() in candidate.parents:
            return FileResponse(candidate)
        return FileResponse(index)


_mount_spa(Path(get_settings().static_dir))
