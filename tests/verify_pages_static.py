import subprocess
import time
import urllib.request
from playwright.sync_api import sync_playwright

api_proc = subprocess.Popen(
    ["npx", "next", "start", "-p", "3000"],
    shell=True,
    stdout=subprocess.DEVNULL,
    stderr=subprocess.STDOUT,
)
srv = subprocess.Popen(
    ["python", "-m", "http.server", "3098"],
    stdout=subprocess.DEVNULL,
    stderr=subprocess.DEVNULL,
)
try:
    for _ in range(30):
        try:
            with urllib.request.urlopen("http://localhost:3000/api/health", timeout=2) as r:
                if r.status == 200:
                    break
        except Exception:
            time.sleep(1)

    with sync_playwright() as p:
        b = p.chromium.launch(headless=True)
        page = b.new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)

        page.goto("http://127.0.0.1:3098/index.html", wait_until="domcontentloaded", timeout=25000)
        page.wait_for_function("document.querySelectorAll('#sel-district option').length >= 55", timeout=15000)
        page.wait_for_function("document.querySelector('#backend-badge').innerText.includes('Backend Live')", timeout=15000)

        # Login inside index.html against localhost:3000 CORS + Bearer bridge
        page.fill("#login-id", "harsh.computer@mpsmartgram.in")
        page.fill("#login-pass", "ChangeMe@MP2026!")
        page.click("#form-login button[type='submit']")
        page.wait_for_function("!document.querySelector('#admin-panel').classList.contains('hidden')", timeout=15000)
        kpis = page.inner_text("#admin-kpis")
        assert "57502" in kpis, f"Expected 57502 villages in Admin KPIs, got {kpis}"

        # Select Sidhi and check Gram Mitra AI
        page.select_option("#sel-district", label="सीधी (Sidhi)")
        page.wait_for_function("document.querySelectorAll('#sel-village option').length > 50", timeout=10000)
        page.fill("#gm-input", "आज गेहूं का मंडी भाव क्या है?")
        page.click("#gm-form button[type='submit']")
        page.wait_for_function("document.querySelector('#gm-chat').innerText.includes('क्विंटल')", timeout=15000)

        print("INDEX.HTML FULL-STACK BRIDGE OK! Admin KPIs:", kpis.replace("\n", " | "))
        assert not errs, f"Console/Page errors: {errs}"
        b.close()
finally:
    srv.terminate()
    subprocess.run(
        ["taskkill", "/F", "/T", "/PID", str(api_proc.pid)],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
