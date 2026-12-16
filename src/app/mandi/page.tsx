"use client";

import React, { useEffect, useState } from "react";
import { Wheat, BellPlus, Star, ExternalLink, AlertTriangle, Truck } from "lucide-react";
import { useApp } from "@/components/AppProvider";

export default function MandiPage() {
  const { preferredVillage, sessionToken } = useApp();
  const [district, setDistrict] = useState("");
  const [commodity, setCommodity] = useState("");
  const [records, setRecords] = useState<Array<Record<string, unknown>>>([]);
  const [freshnessNotice, setFreshnessNotice] = useState("");
  const [isLiveApi, setIsLiveApi] = useState(false);
  const [alerts, setAlerts] = useState<Array<Record<string, unknown>>>([]);

  const [alertCommodity, setAlertCommodity] = useState("Wheat");
  const [alertPrice, setAlertPrice] = useState("2700");

  const loadMandi = async (d = district, c = commodity) => {
    const qs = new URLSearchParams();
    if (d) qs.set("district", d);
    if (c) qs.set("commodity", c);
    if (preferredVillage?.latitude && preferredVillage?.longitude) {
      qs.set("lat", String(preferredVillage.latitude));
      qs.set("lon", String(preferredVillage.longitude));
    }
    const res = await fetch(`/api/mandi?${qs.toString()}`);
    const data = await res.json();
    setRecords(data.records || []);
    setFreshnessNotice(data.freshnessNotice || "");
    setIsLiveApi(Boolean(data.isLiveApi));
  };

  const loadAlerts = async () => {
    if (!sessionToken) return;
    const res = await fetch(`/api/mandi/alerts?sessionToken=${encodeURIComponent(sessionToken)}`);
    const data = await res.json();
    setAlerts(data.items || []);
  };

  useEffect(() => {
    const defaultDist = preferredVillage?.district_name_en || "";
    if (defaultDist && !district) {
      setDistrict(defaultDist);
      loadMandi(defaultDist, commodity);
    } else {
      loadMandi();
    }
    loadAlerts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionToken, preferredVillage]);

  const createAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch("/api/mandi/alerts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionToken,
        districtName: district || preferredVillage?.district_name_en || "Madhya Pradesh",
        commodityEn: alertCommodity,
        targetModalPrice: Number(alertPrice),
        direction: "above",
        isFavorite: true,
      }),
    });
    loadAlerts();
  };

  return (
    <div className="space-y-6">
      <div className="card-surface p-6">
        <div className="flex flex-wrap justify-between items-start gap-3">
          <div>
            <h1 className="text-2xl font-extrabold flex items-center gap-2 text-green-900 dark:text-green-300">
              <Wheat className="w-6 h-6 text-amber-700" /> मध्य प्रदेश मंडी भाव तुलना डैशबोर्ड
            </h1>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              AGMARKNET, e-NAM एवं MP मंडी बोर्ड आधारित भाव, आवक, दूरी एवं अनुमानित परिवहन खर्च।
            </p>
          </div>
          <div className="flex gap-2 text-xs">
            <a href="https://agmarknet.gov.in/" target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg border border-[var(--border)] inline-flex items-center gap-1">
              AGMARKNET <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <a href="https://mandiboard.mp.gov.in/" target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg border border-[var(--border)] inline-flex items-center gap-1">
              MP Mandi Board <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <a href="https://www.enam.gov.in/" target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg border border-[var(--border)] inline-flex items-center gap-1">
              e-NAM <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Strict Honesty Banner */}
        <div
          className={`mt-4 p-3.5 rounded-xl border text-xs sm:text-sm flex items-start gap-2 ${
            isLiveApi
              ? "bg-emerald-50 border-emerald-300 text-emerald-950"
              : "bg-amber-50 dark:bg-amber-950/30 border-amber-300 text-amber-950 dark:text-amber-200"
          }`}
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{freshnessNotice}</span>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            placeholder="जिला खोजें (जैसे: Indore, Sidhi, Sehore)..."
            className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm"
          />
          <input
            type="text"
            value={commodity}
            onChange={(e) => setCommodity(e.target.value)}
            placeholder="फसल चुनें (Wheat, Soybean, Paddy, Gram)..."
            className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm"
          />
          <button type="button" onClick={() => loadMandi(district, commodity)} className="btn-primary text-sm">
            भाव खोजें व तुलना करें
          </button>
        </div>
      </div>

      {/* Price Table */}
      <div className="card-surface p-4 sm:p-5 overflow-x-auto">
        <table className="w-full text-xs sm:text-sm border-collapse">
          <thead>
            <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-left">
              <th className="p-2.5">मंडी / जिला</th>
              <th className="p-2.5">फसल (Commodity)</th>
              <th className="p-2.5">न्यूनतम (₹/क्विं.)</th>
              <th className="p-2.5">अधिकतम (₹/क्विं.)</th>
              <th className="p-2.5">मॉडल भाव</th>
              <th className="p-2.5">आवक (टन)</th>
              <th className="p-2.5">दूरी / परिवहन अनुमान</th>
              <th className="p-2.5">रिपोर्ट तिथि / स्थिति</th>
            </tr>
          </thead>
          <tbody>
            {records.map((r) => (
              <tr key={String(r.id)} className="border-b border-[var(--border)]">
                <td className="p-2.5">
                  <div className="font-bold">{String(r.mandi_name)}</div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {String(r.district_name)} {r.mandi_contact ? `• ☎ ${String(r.mandi_contact)}` : ""}
                  </div>
                </td>
                <td className="p-2.5">
                  <div className="font-semibold">{String(r.commodity_hi)}</div>
                  <div className="text-xs text-[var(--text-muted)]">{String(r.commodity_en)} ({String(r.variety || "FAQ")})</div>
                </td>
                <td className="p-2.5">₹{String(r.min_price)}</td>
                <td className="p-2.5">₹{String(r.max_price)}</td>
                <td className="p-2.5 font-extrabold text-green-800 dark:text-green-300">₹{String(r.modal_price)}</td>
                <td className="p-2.5">{r.arrivals_tonnes != null ? `${r.arrivals_tonnes} T` : "रिपोर्ट नहीं"}</td>
                <td className="p-2.5 text-xs">
                  {r.distance_km != null ? (
                    <span className="inline-flex items-center gap-1">
                      <Truck className="w-3.5 h-3.5" /> ~{String(r.distance_km)} km (₹{String(r.estimated_transport_per_quintal)}/क्विं.)
                    </span>
                  ) : (
                    "गाँव चुनने पर गणना"
                  )}
                </td>
                <td className="p-2.5 text-xs">
                  <div>{String(r.reported_date)}</div>
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${Number(r.is_live_api) ? "bg-green-100 text-green-900" : "bg-amber-100 text-amber-900"}`}>
                    {Number(r.is_live_api) ? "Live API" : "Reference Dataset"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Price Alerts & Favorite Crops */}
      <div className="card-surface p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
        <form onSubmit={createAlert} className="space-y-3">
          <h2 className="font-bold text-base flex items-center gap-2">
            <BellPlus className="w-5 h-5 text-green-700" /> भाव अलर्ट एवं पसंदीदा फसल जोड़ें
          </h2>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={alertCommodity}
              onChange={(e) => setAlertCommodity(e.target.value)}
              className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm"
            >
              <option value="Wheat">गेहूं (Wheat)</option>
              <option value="Soybean">सोयाबीन (Soybean)</option>
              <option value="Paddy">धान (Paddy)</option>
              <option value="Gram">चना (Gram)</option>
              <option value="Mustard">सरसों (Mustard)</option>
              <option value="Maize">मक्का (Maize)</option>
            </select>
            <input
              type="number"
              value={alertPrice}
              onChange={(e) => setAlertPrice(e.target.value)}
              placeholder="लक्ष्य भाव ₹/क्विंटल"
              className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm"
            />
          </div>
          <button type="submit" className="btn-primary text-sm">भाव अलर्ट सहेजें</button>
        </form>

        <div>
          <h3 className="font-bold text-base flex items-center gap-2 mb-2">
            <Star className="w-4 h-4 text-amber-500" /> आपके सक्रिय अलर्ट ({alerts.length})
          </h3>
          <div className="space-y-2 text-xs">
            {alerts.length === 0 && <p className="text-[var(--text-muted)]">अभी कोई अलर्ट सहेजा नहीं गया है।</p>}
            {alerts.map((a) => (
              <div key={String(a.id)} className="p-2.5 rounded-lg bg-[var(--surface-muted)] flex justify-between items-center">
                <span>
                  <strong>{String(a.commodity_en)}</strong> ({String(a.district_name)}) — लक्ष्य ₹{String(a.target_modal_price)}/क्विं.
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`/api/mandi/alerts?id=${a.id}&sessionToken=${encodeURIComponent(sessionToken)}`, { method: "DELETE" });
                    loadAlerts();
                  }}
                  className="text-red-600 font-semibold"
                >
                  हटाएं
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
