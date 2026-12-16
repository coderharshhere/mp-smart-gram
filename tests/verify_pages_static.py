import subprocess
import time
from playwright.sync_api import sync_playwright

srv = subprocess.Popen(
    ["python", "-m", "http.server", "3098"],
    stdout=subprocess.DEVNULL,
    stderr=subprocess.DEVNULL,
)
try:
    time.sleep(1.2)
    with sync_playwright() as p:
        b = p.chromium.launch(headless=True)
        page = b.new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)

        page.goto("http://127.0.0.1:3098/index.html", wait_until="domcontentloaded", timeout=25000)
        page.wait_for_function("document.querySelectorAll('#sel-district option').length >= 55", timeout=10000)
        opts = page.locator("#sel-district option").count()

        page.select_option("#sel-district", label="सीधी (Sidhi)")
        page.wait_for_function("document.querySelectorAll('#sel-village option').length > 50", timeout=10000)
        v_opts = page.locator("#sel-village option").count()

        page.click("#sat-fetch-btn")
        page.wait_for_function(
            "document.querySelector('#sat-box').innerText.includes('sentinel-2-l2a') || document.querySelector('#sat-box').innerText.includes('landsat-c2-l2')",
            timeout=15000,
        )
        sat_txt = page.inner_text("#sat-box")

        print("INDEX.HTML PLAYWRIGHT OK! Districts:", opts, "Sidhi villages options:", v_opts)
        print("SAT BOX:", sat_txt[:150].replace("\n", " "))
        assert not errs, f"Console/Page errors: {errs}"
        b.close()
finally:
    srv.terminate()
