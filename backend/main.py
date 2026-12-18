"""Small read-only API and production frontend server."""
from datetime import date
import json
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.staticfiles import StaticFiles

from .analytics import clean_records, dashboard, serialize

ROOT = Path(__file__).resolve().parents[1]
<<<<<<< HEAD
RAW = json.loads((ROOT / "data" / "service-usage.json").read_text())
=======
try:
    # Generated during the Cloudflare build so the Worker does not need to
    # read a data file from a host filesystem at request time.
    from .dataset import RAW
except ImportError:
    # Local development continues to use the checked-in JSON source file.
    RAW = json.loads((ROOT / "data" / "service-usage.json").read_text())
>>>>>>> 93c9ef9 (cloudflare supported update)
ROWS, QUALITY = clean_records(RAW)
SERVICES = sorted({row.service for row in ROWS})
FIRST_DATE = min(row.date for row in ROWS)
LAST_DATE = max(row.date for row in ROWS)

app = FastAPI(title="Pulse Service Operations API", version="1.0.0")


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/services")
def services():
    return {"services": SERVICES, "start_date": FIRST_DATE, "end_date": LAST_DATE, "quality": QUALITY}


def selection(service: str | None, start_date: date | None, end_date: date | None, q: str):
    start, end = start_date or FIRST_DATE, end_date or LAST_DATE
    if not FIRST_DATE <= start <= end <= LAST_DATE:
        raise HTTPException(422, f"Dates must be ordered and within {FIRST_DATE}–{LAST_DATE}.")
    normalized = service.strip().lower() if service else None
    if normalized and normalized not in SERVICES:
        raise HTTPException(422, "Unknown service.")
    names = [name for name in SERVICES if (not normalized or name == normalized) and q.strip().lower() in name]
    records = [row for row in ROWS if start <= row.date <= end and row.service in names]
    return records, names, start, end


@app.get("/api/usage")
def usage(service: str | None = None, start_date: date | None = None,
          end_date: date | None = None, q: str = Query("", max_length=100)):
    records, _, _, _ = selection(service, start_date, end_date, q)
    return {"count": len(records), "records": serialize(records)}


@app.get("/api/dashboard")
def dashboard_data(service: str | None = None, start_date: date | None = None,
                   end_date: date | None = None, q: str = Query("", max_length=100)):
    records, names, start, end = selection(service, start_date, end_date, q)
    return {"start_date": start, "end_date": end, **dashboard(records, names, start, end)}


# API routes take precedence. In development, Vite proxies /api to port 8000.
DIST = ROOT / "frontend" / "dist"
if DIST.exists():
    app.mount("/", StaticFiles(directory=DIST, html=True), name="frontend")
