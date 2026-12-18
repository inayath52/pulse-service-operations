"""Normalize source rows once, then aggregate without mutating the source."""
from __future__ import annotations

from collections import Counter, defaultdict
from dataclasses import asdict, dataclass
from datetime import date, timedelta
from math import isfinite
from statistics import mean
from typing import Iterable


@dataclass(frozen=True)
class Usage:
    date: date
    service: str
    region: str
    requests: int
    errors: int
    p95_ms: float | None
    cost_usd: float | None


def valid_number(value) -> bool:
    return type(value) in (int, float) and isfinite(value) and value >= 0


def clean_records(raw: list[dict]) -> tuple[list[Usage], dict]:
    """Keep valid counters, but don't invent missing latency, cost or identity.

    The source is one observation per date/service/region. Exact duplicates
    count once. Conflicting rows are quarantined, except when exactly one
    candidate uses the canonical spelling: retain that row, not the ambiguous
    variant. This is deliberate, conservative and independent of input order.
    """
    issues = Counter()
    groups: dict[tuple, list[tuple[Usage, bool, dict]]] = defaultdict(list)
    for source in raw:
        try:
            day = date.fromisoformat(source["date"])
            original = source["service"]
            region = source["region"].strip().lower()
            service = original.strip().lower()
            requests, errors = source["requests"], source["errors"]
            if not service or not region or type(requests) is not int or type(errors) is not int:
                raise ValueError("invalid identity or counters")
            if not 0 <= errors <= requests:
                raise ValueError("invalid counters")
        except (AttributeError, KeyError, TypeError, ValueError):
            issues["invalid_rows"] += 1
            continue

        latency = source.get("p95_ms")
        cost = source.get("cost_usd")
        row = Usage(day, service, region, requests, errors,
                    latency if valid_number(latency) else None,
                    cost if valid_number(cost) else None)
        key = (day, service, region)
        # Compare raw observations, not cleaned measurements: two different
        # invalid values must not be silently treated as exact duplicates.
        if any(existing_source == source for _, _, existing_source in groups[key]):
            issues["duplicates_removed"] += 1
            continue
        groups[key].append((row, original == service, source))

    result = []
    for candidates in groups.values():
        canonical = [item for item in candidates if item[1]]
        if len(candidates) == 1:
            row, canonical_spelling, source = candidates[0]
        elif len(canonical) == 1:
            row, canonical_spelling, source = canonical[0]
            issues["conflicting_rows_quarantined"] += len(candidates) - 1
        else:
            issues["conflicting_rows_quarantined"] += len(candidates)
            continue
        if not canonical_spelling:
            issues["normalized_names"] += 1
        if row.p95_ms is None:
            issues["missing_or_invalid_latency"] += 1
        if row.cost_usd is None:
            issues["missing_or_invalid_cost"] += 1
        result.append(row)

    keys = (
        "duplicates_removed", "conflicting_rows_quarantined", "invalid_rows",
        "normalized_names", "missing_or_invalid_latency", "missing_or_invalid_cost"
    )
    return sorted(result, key=lambda row: (row.date, row.service, row.region)), {
        "source_rows": len(raw),
        "usable_rows": len(result),
        **{key: issues[key] for key in keys},
    }


def summarize(rows: Iterable[Usage]) -> dict:
    rows = list(rows)
    requests = sum(row.requests for row in rows)
    errors = sum(row.errors for row in rows)
    latency = [row.p95_ms for row in rows if row.p95_ms is not None]
    cost = [row.cost_usd for row in rows if row.cost_usd is not None]
    return {
        "observations": len(rows),
        "requests": requests,
        "errors": errors,
        "error_rate": 100 * errors / requests if requests else None,
        "mean_daily_p95_ms": mean(latency) if latency else None,
        "cost_usd": round(sum(cost), 2) if cost else None,
        "latency_observations": len(latency),
        "cost_observations": len(cost),
    }


def date_span(start: date, end: date):
    return (start + timedelta(days=offset) for offset in range((end - start).days + 1))


def weekly_comparison(rows: list[Usage], start: date, end: date) -> dict | None:
    """Compare two adjacent, complete seven-day windows within the selection."""
    if (end - start).days < 13:
        return None
    recent_start = end - timedelta(days=6)
    previous_start = end - timedelta(days=13)
    previous_rows = [row for row in rows if previous_start <= row.date < recent_start]
    recent_rows = [row for row in rows if recent_start <= row.date <= end]
    previous, recent = summarize(previous_rows), summarize(recent_rows)

    # Require at least five distinct daily observations in each week so a
    # sparse or empty period cannot give a misleading change signal.
    def enough_days(items, metric):
        return len({row.date for row in items if metric(row)}) >= 5

    valid_rates = all(enough_days(items, lambda row: row.requests > 0)
                      for items in (previous_rows, recent_rows))
    valid_latency = all(enough_days(items, lambda row: row.p95_ms is not None)
                        for items in (previous_rows, recent_rows))
    rate_before, rate_after = previous["error_rate"], recent["error_rate"]
    latency_before = previous["mean_daily_p95_ms"]
    latency_after = recent["mean_daily_p95_ms"]
    rate_delta = rate_after - rate_before if valid_rates and rate_before is not None and rate_after is not None else None
    latency_delta = latency_after - latency_before if valid_latency and latency_before is not None and latency_after is not None else None

    worsening_rate = rate_delta is not None and rate_delta >= 0.2 and rate_after >= 1.5 * rate_before
    worsening_latency = latency_delta is not None and latency_delta >= 100 and latency_after >= 1.5 * latency_before
    return {
        "previous": previous, "recent": recent,
        "previous_start": previous_start.isoformat(),
        "previous_end": (recent_start - timedelta(days=1)).isoformat(),
        "recent_start": recent_start.isoformat(), "recent_end": end.isoformat(),
        "error_rate_change_pp": rate_delta,
        "latency_change_ms": latency_delta,
        "worsening_rate": worsening_rate,
        "worsening_latency": worsening_latency,
    }


def dashboard(rows: list[Usage], services: list[str], start: date, end: date) -> dict:
    by_service = defaultdict(list)
    by_date = defaultdict(list)
    for row in rows:
        by_service[row.service].append(row)
        by_date[row.date].append(row)

    summaries = []
    insights = []
    for service in services:
        service_rows = by_service[service]
        metrics = summarize(service_rows)
        comparison = weekly_comparison(service_rows, start, end)
        flag = bool(comparison and (comparison["worsening_rate"] or comparison["worsening_latency"]))
        summaries.append({
            "service": service, "regions": sorted({r.region for r in service_rows}),
            **metrics, "comparison": comparison,
            "attention": flag,
            "observed_days": len({r.date for r in service_rows}),
        })
        if flag:
            insights.append({
                "service": service, "comparison": comparison,
                "signals": [
                    signal for signal, active in [
                        ("error_rate", comparison["worsening_rate"]),
                        ("latency", comparison["worsening_latency"]),
                    ] if active
                ],
            })
    insights.sort(key=lambda item: item["comparison"]["error_rate_change_pp"] or 0, reverse=True)
    summaries.sort(key=lambda item: (not item["attention"], -(item["error_rate"] or 0), item["service"]))

    # Overlay the most concerning service on the portfolio chart, when useful.
    focus = insights[0]["service"] if insights and len(services) > 1 else None
    daily = []
    for day in date_span(start, end):
        day_rows = by_date[day]
        daily.append({
            "date": day.isoformat(),
            **summarize(day_rows),
            "observed_services": len({r.service for r in day_rows}),
            "focus_error_rate": summarize(r for r in day_rows if r.service == focus)["error_rate"] if focus else None,
        })

    expected_days = (end - start).days + 1
    observed = len({(r.date, r.service) for r in rows})
    return {
        "summary": summarize(rows),
        "services": summaries,
        "daily": daily,
        "insights": insights,
        "focus_service": focus,
        "coverage": {
            "observed_service_days": observed,
            "expected_service_days": expected_days * len(services),
            "missing_service_days": expected_days * len(services) - observed,
        },
        "comparison_available": expected_days >= 14,
    }


def serialize(rows: list[Usage]) -> list[dict]:
    return [{**asdict(row), "date": row.date.isoformat()} for row in rows]
