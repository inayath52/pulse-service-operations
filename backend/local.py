"""Local FastAPI app that serves the built frontend from disk."""
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from .main import ROOT, app as api_app

app = FastAPI(title=api_app.title, version=api_app.version)
app.include_router(api_app.router)

DIST = ROOT / "frontend" / "dist"

if DIST.is_dir():
    app.mount("/", StaticFiles(directory=DIST, html=True), name="frontend")
