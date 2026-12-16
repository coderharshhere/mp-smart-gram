"use client";

import React, { useEffect, useState } from "react";
import { CloudSun, Wind, Droplets, Thermometer, AlertTriangle } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import type { WeatherForecastResult } from "@/lib/connectors/openMeteo";

export default function WeatherPage() {
  const { preferredVillage } = useApp();
  const [forecast, setForecast] = useState<WeatherForecastResult | null>(null);
  const [locationLabel, setLocationLabel] = useState("Madhya Pradesh");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const qs = preferredVillage?.lgd_code
      ? `?villageLgd=${preferredVillage.lgd_code}`
      : preferredVillage?.district_lgd_code
      ? `?districtLgd=${preferredVillage.district_lgd_code}`
      : "";
    setLoading(true);
    fetch(`/api/weather${qs}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.forecast) setForecast(d.forecast);
        if (d.locationLabel) setLocationLabel(d.locationLabel);
      })
      .finally(() => setLoading(false));
  }, [preferredVillage]);

  return (
    <div className="space-y-6">
      <div className="card-surface p-6">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <div>
            <h1 className="text-2xl font-extrabold flex items-center gap-2 text-green-900 dark:text-green-300">
              <CloudSun className="w-6 h-6 text-sky-600" /> किसान कृषि मौसम डैशबोर्ड — {locationLabel}
            </h1>
            {forecast && (
              <p className="text-xs text-[var(--text-muted)] mt-1">
                प्रदाता: <a href={forecast.providerUrl} target="_blank" rel="noopener noreferrer" className="underline">{forecast.provider}</a> • अपडेट समय: {forecast.updatedAt}
              </p>
            )}
          </div>
        </div>

        {loading && <p className="mt-4 text-sm">लाइव मौसम पूर्वानुमान लोड हो रहा है...</p>}

        {forecast && (
          <>
            <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-[var(--surface-muted)]">
                <div className="text-xs text-[var(--text-muted)] flex items-center gap-1"><Thermometer className="w-3.5 h-3.5" /> वर्तमान तापमान</div>
                <div className="text-2xl font-extrabold mt-1">{forecast.current.temperatureC}°C</div>
                <div className="text-xs">{forecast.current.conditionHi}</div>
              </div>
              <div className="p-4 rounded-xl bg-[var(--surface-muted)]">
                <div className="text-xs text-[var(--text-muted)] flex items-center gap-1"><Droplets className="w-3.5 h-3.5" /> नमी (Humidity)</div>
                <div className="text-2xl font-extrabold mt-1">{forecast.current.humidityPct}%</div>
              </div>
              <div className="p-4 rounded-xl bg-[var(--surface-muted)]">
                <div className="text-xs text-[var(--text-muted)] flex items-center gap-1"><Wind className="w-3.5 h-3.5" /> हवा की गति</div>
                <div className="text-2xl font-extrabold mt-1">{forecast.current.windSpeedKmh} km/h</div>
              </div>
              <div className="p-4 rounded-xl bg-[var(--surface-muted)]">
                <div className="text-xs text-[var(--text-muted)]">वर्तमान वर्षा</div>
                <div className="text-2xl font-extrabold mt-1">{forecast.current.precipitationMm} mm</div>
              </div>
            </div>

            {/* Hindi Alerts */}
            <div className="mt-5 space-y-2.5">
              {forecast.alertsHi.map((a, i) => (
                <div
                  key={i}
                  className={`p-4 rounded-xl border text-sm flex items-start gap-2.5 ${
                    a.severity === "high"
                      ? "bg-red-50 dark:bg-red-950/30 border-red-300"
                      : a.severity === "medium"
                      ? "bg-amber-50 dark:bg-amber-950/30 border-amber-300"
                      : "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300"
                  }`}
                >
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">{a.title}</div>
                    <div className="text-xs mt-0.5">{a.message}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Agricultural Advisories */}
            <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--bg)]">
                <h2 className="font-bold text-sm text-sky-800 dark:text-sky-300">सिंचाई सलाह (Irrigation)</h2>
                <p className="text-xs mt-1">{forecast.advisoriesHi.irrigation}</p>
              </div>
              <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--bg)]">
                <h2 className="font-bold text-sm text-amber-800 dark:text-amber-300">कटाई सलाह (Harvesting)</h2>
                <p className="text-xs mt-1">{forecast.advisoriesHi.harvesting}</p>
              </div>
              <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--bg)]">
                <h2 className="font-bold text-sm text-green-800 dark:text-green-300">छिड़काव सलाह (Spraying)</h2>
                <p className="text-xs mt-1">{forecast.advisoriesHi.spraying}</p>
              </div>
            </div>

            {/* 7-day Forecast */}
            <div className="mt-6">
              <h2 className="font-bold text-lg mb-3">7-दिवसीय मौसम पूर्वानुमान</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-xs">
                {forecast.daily.map((d) => (
                  <div key={d.date} className="p-3 rounded-xl bg-[var(--surface-muted)] text-center">
                    <div className="font-bold">{d.date}</div>
                    <div className="mt-1 text-[var(--text-muted)]">{d.conditionHi}</div>
                    <div className="mt-2 font-extrabold text-sm">
                      {d.tempMaxC}° / {d.tempMinC}°C
                    </div>
                    <div className="mt-1">वर्षा: {d.rainMm} mm ({d.precipProbPct}%)</div>
                    <div>हवा: {d.windMaxKmh} km/h</div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
