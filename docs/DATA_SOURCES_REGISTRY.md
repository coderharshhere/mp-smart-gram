# MP Smart Gram – Official Data Sources & Integration Status Registry

This platform never bypasses CAPTCHAs, logins, TLS restrictions, or government portal terms of use, and never fabricates financial or project records.

| Source | Official URL | Integration Mode | Current Status | Notes & Authorization Workflow |
| --- | --- | --- | --- | --- |
| Local Government Directory (LGD) | https://lgdirectory.gov.in/ | Open-Data Parquet Mirror | **Connected (Live Synced)** | **55** MP Districts, **445** Tehsils, **313** Blocks, **23,011** Gram Panchayats & **57,502** Villages synced with LGD codes. |
| Microsoft Planetary Computer STAC | https://planetarycomputer.microsoft.com/api/stac/v1 | Public STAC REST + SAS Signing | **Connected (Live)** | Keyless Sentinel-2 L2A & Landsat 8/9 imagery, SCL/QA_PIXEL cloud masking, Rasterio/NumPy NDVI/NDMI/EVI/NDWI computation & caching. |
| Open-Meteo Weather | https://open-meteo.com/ | Public REST API | **Connected (Live)** | Real-time & 7-day forecast with Hindi alerts & crop advisories. |
| OpenStreetMap Overpass API | https://overpass-api.de/ | Public Overpass REST API | **Connected (Live)** | Live nearby schools, clinics, banks & markets around any MP village. |
| NeGD India Stack Local (MP) | https://negd.gov.in/isl/Directory/statedata/337 | Public HTML Directory (`BeautifulSoup`) | **Connected (Live)** | Verified MP state digital governance directory & Panchayat Darpan official nodal contact (`epanchayat@mp.gov.in`). |
| AGMARKNET / Data.gov.in | https://data.gov.in/ | Official OGD REST API | **Connected when `DATA_GOV_API_KEY` is set** | Paginated statewide MP Mandi ingestion (1,000+ records verified with key); falls back to clearly labeled Reference dataset when unset. |
| MP Panchayat Darpan | https://mppanchayatdarpan.gov.in/ | Authorized Web API + Bulk Fallback | **Requires Departmental Authorization** | Internal NIC/MP PRD Web API (`epanchayat@mp.gov.in`, V K Tripathi, `9425921500`); API Access Request Workflow built into `/admin`. |
| eGramSwaraj (MoPR) | https://egramswaraj.gov.in/ | Authorized API + Bulk ZIP/CSV | **Requires Departmental Authorization** | Portal uses session/CAPTCHA forms & self-signed chain; statewide bulk `.zip`/`.csv` import supported in `/admin`. |
| MGNREGA (MoRD) | https://nrega.nic.in/ | Authorized API + Bulk ZIP/CSV | **Requires Departmental Authorization** | Automated extraction throttled (`503`); statewide bulk `.zip`/`.csv` & configurable `NREGA_API_URL` supported. |
| AuditOnline / Gram Manchitra / PMAY-G / JJM / PFMS / MP Bhulekh / MP e-Uparjan / API Setu | Respective `.gov.in` portals | Official Portal Links + Bulk Import | **Portal Links & Authorized Connectors** | Direct step-by-step Hindi instructions and verified links in `/kisan-seva` and `/schemes`. |
