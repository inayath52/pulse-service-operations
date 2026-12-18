"""Optional end-to-end smoke test. Install Playwright separately and start the app."""
import os

from playwright.sync_api import expect, sync_playwright

BASE_URL = os.environ.get("PULSE_BASE_URL", "http://127.0.0.1:8000")


def main():
    with sync_playwright() as playwright:
        options = {}
        if executable := os.environ.get("PULSE_BROWSER_EXECUTABLE"):
            options["executable_path"] = executable
        browser = playwright.chromium.launch(**options)
        page = browser.new_page(viewport={"width": 1440, "height": 1000})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(BASE_URL)
        expect(page.get_by_role("heading", name="search is getting worse")).to_be_visible()
        expect(page.locator("tbody tr")).to_have_count(8)

        page.get_by_role("button", name="Investigate service").click()
        expect(page.locator("tbody tr")).to_have_count(1)
        expect(page.get_by_label("Service", exact=True)).to_have_value("search")
        page.get_by_role("button", name="7 days").click()
        expect(page.get_by_text("Weekly comparison unavailable")).to_be_visible()
        expect(page.locator(".metric-value").nth(1)).to_have_text("2.70%")

        page.get_by_role("button", name="Reset", exact=True).click()
        expect(page.locator("tbody tr")).to_have_count(8)
        page.get_by_label("From", exact=True).fill("2026-10-20")
        expect(page.get_by_text("8 services · 20 Oct – 30 Oct 2026")).to_be_visible()
        page.get_by_role("button", name="Reset", exact=True).click()
        expect(page.get_by_text("8 services · 1 Oct – 30 Oct 2026")).to_be_visible()

        page.get_by_label("Search services").fill("ledger")
        expect(page.locator("tbody tr")).to_have_count(1)
        expect(page.get_by_role("button", name="ledger ap-south-1")).to_be_visible()
        page.get_by_label("Search services").fill("bogus")
        expect(page.get_by_role("heading", name="No matching services")).to_be_visible()
        page.get_by_role("button", name="Reset filters").click()
        expect(page.locator("tbody tr")).to_have_count(8)

        page.get_by_role("button", name="View details").click()
        expect(page.get_by_text("Source audit")).to_be_visible()
        page.get_by_role("button", name="Hide details").click()
        page.get_by_role("button", name="Requests", exact=True).click()
        expect(page.locator("tbody tr").first).to_contain_text("web-gateway")

        page.set_viewport_size({"width": 390, "height": 844})
        page.wait_for_timeout(150)
        assert page.evaluate("document.documentElement.scrollWidth === window.innerWidth"), "Mobile page overflow"
        assert not errors, errors
        browser.close()
    print("Browser smoke passed: load, investigation, date filters, search, empty state, audit, sorting and mobile.")


if __name__ == "__main__":
    main()
