import http.cookiejar
import json
import subprocess
import time
import urllib.error
import urllib.request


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
                    health = json.loads(r.read().decode())
                    print("HEALTH:", health)
                    break
            except Exception:
                time.sleep(1)

        cj = http.cookiejar.CookieJar()
        opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))

        def get(path: str, timeout: int = 45):
            with opener.open("http://127.0.0.1:3099" + path, timeout=timeout) as r:
                return r.status, r.read().decode("utf-8", "replace")

        def post(path: str, payload: dict, timeout: int = 60):
            req = urllib.request.Request(
                "http://127.0.0.1:3099" + path,
                data=json.dumps(payload).encode(),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with opener.open(req, timeout=timeout) as r:
                return r.status, r.read().decode("utf-8", "replace")

        s, home = get("/")
        assert s == 200 and "MP Smart Gram" in home and "8435273042" in home
        print("HOME OK (200, Hindi + Harsh Helper present)")

        s, loc = get("/api/locations?type=search&q=Sidhi")
        loc_d = json.loads(loc)
        assert s == 200 and len(loc_d["items"]) > 0
        v0 = loc_d["items"][0]
        vcode = v0["lgd_code"]
        print("SEARCH SIDHI OK:", v0["name_en"], vcode)

        s, vpage = get(f"/village/{vcode}")
        assert s == 200 and v0["name_en"] in vpage
        print("VILLAGE PAGE OK (200)")

        s, wx = get(f"/api/weather?villageLgd={vcode}")
        wxd = json.loads(wx)
        assert s == 200 and wxd["ok"] is True and "current" in wxd["forecast"]
        print("LIVE OPEN-METEO WEATHER OK:", wxd["forecast"]["current"]["temperatureC"], "C")

        s, gm = post(
            "/api/ai/gram-mitra",
            {"query": "आज गेहूं का मंडी भाव क्या है?", "villageLgdCode": vcode, "language": "hi"},
        )
        gmd = json.loads(gm)
        assert s == 200 and len(gmd["citations"]) > 0
        print("GRAM MITRA RAG OK, citations:", len(gmd["citations"]))

        s, hr = post(
            "/api/helper",
            {
                "requesterName": "Ramesh Smoke Test",
                "requesterPhone": "9876543210",
                "serviceType": "PM-KISAN",
                "requestMode": "callback",
                "description": "Need eKYC help",
            },
        )
        hrd = json.loads(hr)
        assert s == 201 and hrd["trackingCode"].startswith("HH-")
        print("HARSH HELPER SUBMIT OK:", hrd["trackingCode"])

        try:
            get("/api/admin/overview")
            raise AssertionError("Expected 401 on unauthenticated admin")
        except urllib.error.HTTPError as e:
            assert e.code == 401
            print("ADMIN RBAC GUARD OK (401 unauth)")

        s, _ = post(
            "/api/auth/login",
            {"identifier": "harsh.computer@mpsmartgram.in", "password": "ChangeMe@MP2026!"},
        )
        assert s == 200
        s, ov = get("/api/admin/overview")
        ovd = json.loads(ov)
        assert s == 200 and ovd["counts"]["villages"] >= 50000
        print("ADMIN LOGIN + OVERVIEW OK, villages:", ovd["counts"]["villages"])

        s, sync_all = post("/api/admin/sync-all", {}, timeout=90)
        sad = json.loads(sync_all)
        assert s == 200 and sad["ok"] is True and sad["records_fetched"] >= 1
        print("SYNC ALL MP OK:", sad["status"], "fetched:", sad["records_fetched"], "upserted:", sad["records_upserted"], "failed:", sad["failed_requests"])

        s, sat = get(f"/api/satellite?villageLgd={vcode}&analyze=true", timeout=90)
        satd = json.loads(sat)
        assert s == 200 and satd["analysis"]["ok"] is True
        latest_sat = satd["analysis"]["latest"]
        assert latest_sat["collection"] in ("sentinel-2-l2a", "landsat-c2-l2")
        assert latest_sat["ndvi_mean"] is not None and latest_sat["ndmi_mean"] is not None
        print("PLANETARY COMPUTER STAC SATELLITE OK:", latest_sat["collection"], latest_sat["observation_date"], "NDVI:", latest_sat["ndvi_mean"])

        s, sm = get("/sitemap.xml")
        assert s == 200 and "<urlset" in sm
        print("SITEMAP OK (200)")

        # Test Citizen Registration with full District + Village profile & personalization
        cj_user = http.cookiejar.CookieJar()
        user_opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj_user))
        reg_payload = {
            "fullName": "Kisan Smoke User",
            "phone": f"9{int(time.time()) % 1000000000:09d}",
            "password": "UserPass@2026",
            "preferredDistrictLgd": v0["district_lgd_code"],
            "preferredBlockLgd": v0.get("block_lgd_code"),
            "preferredGpLgd": v0.get("gp_lgd_code"),
            "preferredVillageLgd": vcode,
            "consentAccepted": True,
        }
        req_reg = urllib.request.Request(
            "http://127.0.0.1:3099/api/auth/register",
            data=json.dumps(reg_payload).encode(),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with user_opener.open(req_reg, timeout=15) as r:
            reg_d = json.loads(r.read().decode())
            assert r.status == 201 and reg_d["preferredVillage"]["lgd_code"] == vcode
            print("USER REGISTER WITH VILLAGE OK:", reg_d["preferredVillage"]["name_en"])

        with user_opener.open("http://127.0.0.1:3099/api/auth/me", timeout=15) as r:
            me_d = json.loads(r.read().decode())
            assert r.status == 200 and me_d["preferredVillage"]["lgd_code"] == vcode and me_d["needsLocationSetup"] is False
            print("AUTH ME PERSONALIZATION OK:", me_d["preferredVillage"]["district_name_en"])

        print("ALL E2E HTTP CHECKS PASSED!")
    finally:
        subprocess.run(
            ["taskkill", "/F", "/T", "/PID", str(proc.pid)],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )


if __name__ == "__main__":
    main()
