# MP Smart Gram – Official Government Data Sources & Integration Status Registry

This platform never bypasses CAPTCHAs, logins, or government portal restrictions, and never fabricates financial or project records.

| Source | Official URL | Integration Mode | Status | Notes & Limitations |
| --- | --- | --- | --- | --- |
| Local Government Directory (LGD) | https://lgdirectory.gov.in/ | Open-Data Parquet Mirror | **Connected (Live Synced)** | Full MP Districts, Tehsils, Blocks, Gram Panchayats, Villages & Pincodes synced with LGD codes. |
| Open-Meteo Weather | https://open-meteo.com/ | Public REST API | **Connected (Live)** | Real-time & 7-day forecast with Hindi alerts & crop advisories; ~11 km model resolution. |
| AGMARKNET / Data.gov.in | https://agmarknet.gov.in/ | Public REST API | **Requires `DATA_GOV_API_KEY`** | Falls back to clearly labeled Reference/Cached MP Mandi dataset when key is unset. |
| MP Mandi Board | https://mandiboard.mp.gov.in/ | Portal + CSV Import | **Manual Import Ready** | Direct unauthenticated API unavailable; official bulletins importable in Admin. |
| e-NAM | https://www.enam.gov.in/ | Portal Link | **Requires Govt Authorization** | Direct portal link provided. |
| eGramSwaraj | https://egramswaraj.gov.in/ | Verified CSV/JSON Import + Portal Link | **Manual Import Ready** | Official GPDP & financial CSV reports can be uploaded via `/admin`; sample reference rows clearly labeled. |
| MP Panchayat Darpan | https://mppanchayatdarpan.gov.in/ | Portal Link + CSV Import | **Requires Govt Authorization** | Portal uses session/CAPTCHA; direct official portal link provided. |
| MGNREGA | https://nrega.nic.in/ | Portal Link + CSV Import | **Manual Import Ready** | Official MIS CSV imports supported in Admin. |
| AuditOnline | https://auditonline.gov.in/ | Portal Link | **Requires Govt Authorization** | Direct link per Gram Panchayat for statutory audit reports. |
| Gram Manchitra | https://grammanchitra.gov.in/ | Portal Link | **Requires Govt Authorization** | Supplemented with OpenStreetMap + Leaflet interactive map. |
| PMAY-G | https://pmayg.nic.in/ | Portal Link + CSV Import | **Manual Import Ready** | Included in Scheme Finder & Admin CSV importer. |
| Jal Jeevan Mission | https://ejalshakti.gov.in/ | Portal Link + CSV Import | **Manual Import Ready** | Included in project tracking & Admin CSV importer. |
| PFMS | https://pfms.nic.in/ | Portal Link | **Requires Govt Authorization** | Citizen-facing DBT check opens official PFMS portal directly. |
| MP Bhulekh | https://webgis2.mpbhulekh.gov.in/ | Portal Link + Hindi Guide | **Requires Govt Authorization** | Step-by-step Khasra/Khatauni/B-1 guide in Kisan Seva Kendra. |
| MP e-Uparjan | https://mpeuparjan.mp.gov.in/ | Portal Link + Hindi Guide | **Requires Govt Authorization** | MSP procurement & registration guidance in Kisan Seva Kendra. |
| API Setu | https://apisetu.gov.in/ | Institutional OAuth API | **Requires Govt Authorization** | Requires partner onboarding credentials. |
| Copernicus Sentinel-2 | https://dataspace.copernicus.eu/ | REST API | **Requires Credentials** | Cloud cover, 10m resolution & revisit delay caveats explicitly shown. |
