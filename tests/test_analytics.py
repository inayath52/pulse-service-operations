import unittest
from datetime import date

from fastapi.testclient import TestClient

from backend.analytics import clean_records, summarize, weekly_comparison
from backend.main import app, ROWS, QUALITY


def example(**changes):
    return {"date": "2026-10-01", "service": "payments-api", "region": "ap-south-1",
            "requests": 100, "errors": 5, "p95_ms": 200, "cost_usd": 10.25, **changes}


class CleaningTests(unittest.TestCase):
    def test_deduplication_and_case_collision_are_order_independent(self):
        legitimate = example()
        ambiguous = example(service="Payments-API", requests=1000, errors=1)
        for source in ([legitimate, legitimate, ambiguous], [ambiguous, legitimate, legitimate]):
            rows, quality = clean_records(source)
            self.assertEqual(len(rows), 1)
            self.assertEqual(rows[0].requests, 100)
            self.assertEqual(quality["duplicates_removed"], 1)
            self.assertEqual(quality["conflicting_rows_quarantined"], 1)

    def test_missing_metrics_preserve_other_measurements(self):
        rows, quality = clean_records([example(p95_ms=None, cost_usd=-42),
                                       example(date="2026-10-02", requests=900, errors=9)])
        metrics = summarize(rows)
        self.assertEqual(metrics["requests"], 1000)
        self.assertAlmostEqual(metrics["error_rate"], 1.4)
        self.assertEqual(metrics["mean_daily_p95_ms"], 200)
        self.assertEqual(metrics["cost_usd"], 10.25)
        self.assertEqual(quality["missing_or_invalid_cost"], 1)
        self.assertEqual(quality["missing_or_invalid_latency"], 1)

    def test_zero_traffic_and_missing_measurements_are_undefined(self):
        rows, _ = clean_records([example(requests=0, errors=0, p95_ms=None, cost_usd=None)])
        metrics = summarize(rows)
        self.assertIsNone(metrics["error_rate"])
        self.assertIsNone(metrics["mean_daily_p95_ms"])
        self.assertIsNone(metrics["cost_usd"])

    def test_actual_dataset_audit(self):
        self.assertEqual(QUALITY["source_rows"], 241)
        self.assertEqual(QUALITY["usable_rows"], 239)
        self.assertEqual(QUALITY["duplicates_removed"], 1)
        self.assertEqual(QUALITY["conflicting_rows_quarantined"], 1)
        self.assertEqual(QUALITY["missing_or_invalid_latency"], 2)
        self.assertEqual(QUALITY["missing_or_invalid_cost"], 1)
        self.assertEqual(summarize(ROWS)["requests"], 44229319)

    def test_short_window_has_no_weekly_comparison(self):
        self.assertIsNone(weekly_comparison(ROWS, date(2026, 10, 24), date(2026, 10, 30)))


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_dashboard_detects_actual_deterioration(self):
        response = self.client.get("/api/dashboard")
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["coverage"]["missing_service_days"], 1)
        self.assertEqual(payload["insights"][0]["service"], "search")
        self.assertTrue(payload["insights"][0]["comparison"]["worsening_rate"])
        self.assertTrue(payload["insights"][0]["comparison"]["worsening_latency"])

    def test_api_filters_and_date_validation(self):
        response = self.client.get("/api/dashboard", params={
            "service": "search", "start_date": "2026-10-24", "end_date": "2026-10-30"
        })
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual([s["service"] for s in payload["services"]], ["search"])
        self.assertEqual(payload["summary"]["observations"], 7)
        self.assertEqual(len(payload["daily"]), 7)
        self.assertAlmostEqual(payload["summary"]["error_rate"], 2.695, places=3)
        self.assertEqual(self.client.get("/api/usage?service=no-such-service").status_code, 422)
        self.assertEqual(self.client.get("/api/dashboard?start_date=2026-10-30&end_date=2026-10-01").status_code, 422)
        self.assertEqual(self.client.get("/api/usage?q=ledger").json()["count"], 30)

    def test_empty_search_is_safe(self):
        payload = self.client.get("/api/dashboard?q=nonexistent").json()
        self.assertEqual(payload["services"], [])
        self.assertIsNone(payload["summary"]["error_rate"])
        self.assertEqual(payload["coverage"]["expected_service_days"], 0)


if __name__ == "__main__":
    unittest.main()
