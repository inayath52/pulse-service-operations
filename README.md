# Pulse — Service Operations Dashboard

A read-only morning dashboard for an operations lead. It turns the supplied 30-day service-usage dataset into three KPIs, a reliability trend, service cost comparison, and a sortable breakdown that highlights services worth investigating.

Built for the ID8NXT take-home using React, Vite, Recharts and FastAPI. The API owns validation, filtering and calculations; the frontend displays its results.

## Run it

From the repository root, with Docker and Docker Compose installed:

```bash
docker compose up --build
```

Open **http://localhost:8000**. API docs are at http://localhost:8000/docs.

Alternatively, with Python 3.10+ and Node.js 20+ installed (no Docker required):

```bash
python run.py
```

This creates a virtual environment, installs the locked frontend dependencies and pinned Python dependencies, builds React and starts FastAPI. No API keys, database or external services are needed at runtime. Use Ctrl+C to stop.

## Deploy to Cloudflare Workers

Install `uv`, Node.js 20+, and authenticate Wrangler with your Cloudflare account. The Worker build command in `wrangler.jsonc` runs `.cf-build.sh`, which builds the frontend assets and embeds the dataset. Deploy from the repository root with:

```bash
uv run pywrangler deploy
```

For Cloudflare Workers Builds, use `uv run pywrangler deploy` as the deploy command. Wrangler runs the configured build step before deployment, and Pywrangler bundles the Python dependencies from `pyproject.toml`.

## What to look at first

The default selection is the full dataset (1–30 October 2026), not today's date. For an operations lead with ten minutes:

1. Check total traffic, the **traffic-weighted error rate** and observed cost.
2. Follow the automatic attention signal. On the supplied data, `search` has a 2.70% error rate for 24–30 Oct vs 0.84% for 17–23 Oct, while mean daily p95 rises from 331 ms to 1,059 ms.
3. Click **Investigate service** or any service name to filter the entire dashboard; change the dates or search for a service. Click table headings to sort.
4. Expand **Data quality** to see source-wide cleaning decisions and selected-period measurement coverage.

## Architecture

```text
data/service-usage.json (unchanged source)
             |
    backend/analytics.py
    validate -> deduplicate -> quarantine -> normalize
             |
    FastAPI endpoints (filter + aggregate)
             |
    React dashboard (same-origin fetch)
```

One process serves both the API and the built frontend in production. There is no separate database because the input is a small, fixed dataset; it is loaded once at startup. Vite proxies API calls during development.

- `backend/analytics.py`: pure cleaning and calculation functions.
- `backend/main.py`: API, filter validation and static frontend.
- `frontend/src/App.jsx`: filter state, API fetching and dashboard layout.
- `frontend/src/components/`: overview cards, attention and audit, charts and sortable service table.
- `tests/test_analytics.py`: data-handling and API regression tests.

## Data quality decisions

Source: [provided service-usage.json](https://hiring.id8devhub.com/datasets/service-usage.json), downloaded unchanged and committed in `data/`.

| Issue | Decision |
| --- | --- |
| Exact duplicate: payments-api, 12 Oct | Count once using the date/service/region observation key and raw-value equality. |
| Conflicting identity: Payments-API, 19 Oct | Lowercasing collides with an existing, canonical payments-api record with different metrics. Retain the one canonical record; quarantine the ambiguous variant. Do not guess which service it belongs to. |
| Missing latency (media-resize, 5 Oct; auth-api, 15 Oct) | Preserve the row and retain latency as null. Exclude null latency from averages, never substitute zero. |
| Negative cost (search, 9 Oct) | Treat cost as unavailable, preserve requests/errors/latency, exclude the invalid cost from totals. |
| Missing web-gateway observation, 19 Oct | Identify missing service-day coverage; do not invent traffic, cost or error counts. |

The source has **241 rows**. After removing 1 exact duplicate and quarantining 1 conflicting row, **239 observations** remain (239/240 expected service-days). Two latency values and one cost value are unavailable. The dashboard shows both the source-wide audit and coverage for the current filter.

For additional conflicting rows with no uniquely canonical candidate, all candidates for the observation key are quarantined. A unique, noncanonical name is normalized. Invalid identities and impossible request/error counters are rejected.

## Metric definitions

- **Total requests:** sum of valid request counts.
- **Error rate:** sum(errors) / sum(requests) × 100. This weights by traffic rather than averaging daily percentages. Zero traffic yields null.
- **Observed cost:** sum of valid, non-negative cost measurements in USD. It may understate true spend when measurements are missing.
- **Mean daily p95:** arithmetic mean of available daily service-level p95 latency observations. This is **not** the overall 95th percentile across raw request latency; the source does not contain that distribution.
- **Change signal:** compare the final seven days in the selected date range against the seven preceding days. Require at least 14 selected days and five distinct observed days with usable measurements per week. Flag if error rate rises by at least 0.20 percentage points **and** 50% relative, or mean daily p95 rises by at least 100 ms **and** 50% relative. These are illustrative investigation thresholds, not contractual SLOs. “No signal” does not imply healthy.

All date ranges are inclusive. Search is a case-insensitive service-name substring and intersects with the dropdown. The API returns null for undefined metrics, including empty selections.

## API

| Endpoint | Purpose |
| --- | --- |
| `GET /api/health` | Health check |
| `GET /api/services` | Service names, date boundaries, source quality audit |
| `GET /api/usage` | Cleaned, filtered usage records |
| `GET /api/dashboard` | Filtered KPIs, daily series, service summaries, comparison and insights |

Both usage and dashboard accept optional `service`, `q`, `start_date` and `end_date` parameters. Dates use ISO YYYY-MM-DD, and invalid dates or unknown services return 422. Omitted dates default to the full dataset.

Example:

```bash
curl 'http://localhost:8000/api/dashboard?service=search&start_date=2026-10-17&end_date=2026-10-30'
```

## Tests

Run inside the Docker container:

```bash
docker compose exec dashboard python -m unittest discover -s tests -v
```

Or locally after `python run.py` creates the virtual environment (Linux/macOS):

```bash
.venv/bin/python -m unittest discover -s tests -v
```

On Windows use `.venv\Scripts\python.exe`.

The eight tests cover order-independent deduplication and conflicts, missing values, weighted error rates, zero requests, the real dataset audit, comparison availability, deterioration detection, filtering and empty responses.

### Optional browser smoke test

With the app running, use a separate Python environment with Playwright installed:

```bash
python -m pip install playwright
python -m playwright install chromium
python tests/browser_smoke.py
```

The browser smoke test checks the actual dashboard, investigation action, date filters, search and empty state, sorting, data-quality details and responsive overflow. It is optional; the backend tests do not require a browser.

## One thing I would change

With more time, I would replace the illustrative global change thresholds with configurable, service-specific reliability baselines/SLOs and verify alert quality against longer historical data. Different services have different normal response times and error rates; the current rule is transparent and useful for investigation, but not an incident detector.

## Implementation notes

- Source data is immutable; cleaned observations are held in memory.
- The service-day coverage calculation assumes one expected observation per service per date, consistent with this dataset. A real multi-region pipeline should use an explicit expected inventory and reporting cadence.
- The application deliberately does not attempt to infer the identity of the conflicting case-variant row.
- AI assistance was used to implement and review the dashboard, as encouraged by the assignment. The repository documents the resulting decisions and trade-offs.
