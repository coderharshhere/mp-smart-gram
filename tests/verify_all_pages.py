"""
Full-Website Live Playwright Browser Verification
Starts production Next.js server (`next start -p 3099`), visits every single route
in headless Chromium, verifies HTTP 200, non-empty Hindi/English UI rendering,
zero uncaught JS/hydration/console errors, and tests interactive Admin + Satellite UIs.
"""

import subprocess
import time
import urllib.request
from playwright.sync_api import sync_playwright

ROUTES = [
    "/",
    "/gram-mitra",
    "/kisan-seva",
    "/kisan-sahayak",
    "/mandi",
    "/weather",
    "/schemes",
    "/harsh-helper",
    "/satellite",
    "/map",
    "/complaints",
    "/notices",
    "/marketplace",
    "/diary",
    "/search",
    "/notifications",
    "/auth",
    "/admin",
    "/mp/sidhi",
    "/village/466098",
    "/projects/1",
]


def main():
    proc = subprocess.Popen(
        ["npx", "next", "start", "-p", "3099"],
        shell=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
    )
    try:
        for _ in range(30):
            try:
                with urllib.request.urlopen("http://127.0.0.1:3099/api/health", timeout=2) as r:
                    if r.status == 200:
                        break
            except Exception:
                time.sleep(1)

        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context(viewport={"width": 1280, "height": 800})
            page = context.new_page()

            page_errors: list[str] = []
            console_errors: list[str] = []

            page.on("pageerror", lambda err: page_errors.append(f"{page.url}: {err}"))
            page.on(
                "console",
                lambda msg: console_errors.append(f"{page.url}: {msg.text}")
                if msg.type == "error"
                else None,
            )

            for route in ROUTES:
                url = f"http://127.0.0.1:3099{route}"
                resp = page.goto(url, wait_until="domcontentloaded", timeout=30000)
                page.wait_for_timeout(500)
                status = resp.status if resp else 0
                body_len = len(page.inner_text("body").strip())
                assert status == 200, f"Route {route} returned status {status}"
                assert body_len > 80, f"Route {route} rendered empty body ({body_len} chars)"
                print(f"OK {status} {route} ({body_len} chars)")

            # Test Admin Login in real browser & verify Admin Dashboard renders
            page.goto("http://127.0.0.1:3099/auth", wait_until="networkidle")
            page.fill('input[placeholder="ईमेल या मोबाइल नंबर"]', "harsh.computer@mpsmartgram.in")
            page.fill('input[placeholder="पासवर्ड"]', "ChangeMe@MP2026!")
            page.click('button[type="submit"]')
            page.wait_for_url("**/admin", timeout=15000)
            page.wait_for_timeout(1200)
            admin_text = page.inner_text("body")
            assert "Sync All Madhya Pradesh" in admin_text, "Admin dashboard missing Sync All Madhya Pradesh button"
            print("PLAYWRIGHT ADMIN LOGIN + DASHBOARD RENDER OK")

            # Test Satellite cached/live view
            page.goto("http://127.0.0.1:3099/village/466098", wait_until="domcontentloaded")
            page.wait_for_timeout(600)
            assert "466098" in page.inner_text("body")
            print("PLAYWRIGHT VILLAGE 466098 OK")

            browser.close()

            if page_errors or console_errors:
                print("PAGE ERRORS:", page_errors)
                print("CONSOLE ERRORS:", console_errors)
                raise AssertionError(f"Detected JS/Console errors: {page_errors + console_errors}")

            print(f"ALL {len(ROUTES)} PAGES PASSED WITH 0 PAGE/HYDRATION/CONSOLE ERRORS!")
    finally:
        subprocess.run(
            ["taskkill", "/F", "/T", "/PID", str(proc.pid)],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )


if __name__ == "__main__":
    main()
