"use client";

import React, { useEffect, useState } from "react";
import { Navigation } from "lucide-react";

interface OptionItem {
  lgd_code: number;
  name_en: string;
  name_hi?: string | null;
}

export interface SelectedLocationCodes {
  districtLgd: number | null;
  tehsilLgd: number | null;
  blockLgd: number | null;
  gpLgd: number | null;
  villageLgd: number | null;
}

export function LocationPickerFields({
  value,
  onChange,
  requiredVillage = false,
}: {
  value: SelectedLocationCodes;
  onChange: (next: SelectedLocationCodes) => void;
  requiredVillage?: boolean;
}) {
  const [districts, setDistricts] = useState<OptionItem[]>([]);
  const [tehsils, setTehsils] = useState<OptionItem[]>([]);
  const [blocks, setBlocks] = useState<OptionItem[]>([]);
  const [gpsList, setGpsList] = useState<OptionItem[]>([]);
  const [villages, setVillages] = useState<OptionItem[]>([]);
  const [gpsSuggestions, setGpsSuggestions] = useState<Array<Record<string, unknown>>>([]);
  const [gpsStatus, setGpsStatus] = useState("");

  useEffect(() => {
    fetch("/api/locations?type=districts")
      .then((r) => r.json())
      .then((d) => setDistricts(d.items || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!value.districtLgd) {
      setTehsils([]);
      setBlocks([]);
      setGpsList([]);
      setVillages([]);
      return;
    }
    fetch(`/api/locations?type=tehsils&districtLgd=${value.districtLgd}`)
      .then((r) => r.json())
      .then((d) => setTehsils(d.items || []));
    fetch(`/api/locations?type=blocks&districtLgd=${value.districtLgd}`)
      .then((r) => r.json())
      .then((d) => setBlocks(d.items || []));
    fetch(`/api/locations?type=gram_panchayats&districtLgd=${value.districtLgd}`)
      .then((r) => r.json())
      .then((d) => setGpsList(d.items || []));
    if (!value.blockLgd && !value.gpLgd) {
      fetch(`/api/locations?type=villages&districtLgd=${value.districtLgd}`)
        .then((r) => r.json())
        .then((d) => setVillages(d.items || []));
    }
  }, [value.districtLgd, value.blockLgd, value.gpLgd]);

  useEffect(() => {
    if (!value.blockLgd) return;
    fetch(`/api/locations?type=gram_panchayats&blockLgd=${value.blockLgd}`)
      .then((r) => r.json())
      .then((d) => setGpsList(d.items || []));
    fetch(`/api/locations?type=villages&blockLgd=${value.blockLgd}`)
      .then((r) => r.json())
      .then((d) => setVillages(d.items || []));
  }, [value.blockLgd]);

  useEffect(() => {
    if (!value.gpLgd) return;
    fetch(`/api/locations?type=villages&gpLgd=${value.gpLgd}`)
      .then((r) => r.json())
      .then((d) => setVillages(d.items || []));
  }, [value.gpLgd]);

  const detectGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus("GPS उपलब्ध नहीं है।");
      return;
    }
    setGpsStatus("स्थान खोजा जा रहा है...");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const res = await fetch(`/api/locations?type=gps&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`);
        const data = await res.json();
        setGpsSuggestions(data.items || []);
        setGpsStatus("नजदीकी गाँव चुनें:");
      },
      () => setGpsStatus("GPS अनुमति नहीं मिली; कृपया नीचे से जिला व गाँव चुनें।")
    );
  };

  return (
    <div className="p-3.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-sm text-green-900 dark:text-green-300">
          अपना गाँव व जिला चुनें (Personalize Data)
        </span>
        <button
          type="button"
          onClick={detectGps}
          className="px-2.5 py-1 rounded-lg border border-green-700 text-green-800 dark:text-green-300 font-semibold inline-flex items-center gap-1"
        >
          <Navigation className="w-3.5 h-3.5" /> GPS से चुनें
        </button>
      </div>

      {gpsStatus && <p className="text-[11px] text-amber-800 dark:text-amber-300">{gpsStatus}</p>}
      {gpsSuggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {gpsSuggestions.slice(0, 5).map((g) => (
            <button
              key={String(g.lgd_code)}
              type="button"
              onClick={() => {
                onChange({
                  districtLgd: Number(g.district_lgd_code),
                  tehsilLgd: null,
                  blockLgd: g.block_lgd_code ? Number(g.block_lgd_code) : null,
                  gpLgd: g.gp_lgd_code ? Number(g.gp_lgd_code) : null,
                  villageLgd: Number(g.lgd_code),
                });
                setGpsSuggestions([]);
                setGpsStatus(`चयनित: ${g.name_en}, ${g.district_name_en}`);
              }}
              className="px-2 py-1 rounded bg-[var(--surface)] border border-green-700 font-semibold"
            >
              {String(g.name_hi || g.name_en)} ({String(g.district_name_en)})
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label className="block font-semibold mb-0.5">जिला (District) *</label>
          <select
            required={requiredVillage}
            autoComplete="off"
            suppressHydrationWarning
            value={value.districtLgd ?? ""}
            onChange={(e) =>
              onChange({
                districtLgd: e.target.value ? Number(e.target.value) : null,
                tehsilLgd: null,
                blockLgd: null,
                gpLgd: null,
                villageLgd: null,
              })
            }
            className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--surface)]"
          >
            <option value="">-- जिला चुनें --</option>
            {districts.map((d) => (
              <option key={d.lgd_code} value={d.lgd_code}>
                {d.name_hi ? `${d.name_hi} (${d.name_en})` : d.name_en}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold mb-0.5">तहसील (Tehsil)</label>
          <select
            autoComplete="off"
            suppressHydrationWarning
            disabled={!value.districtLgd}
            value={value.tehsilLgd ?? ""}
            onChange={(e) =>
              onChange({
                ...value,
                tehsilLgd: e.target.value ? Number(e.target.value) : null,
              })
            }
            className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] disabled:opacity-50"
          >
            <option value="">-- तहसील चुनें --</option>
            {tehsils.map((t) => (
              <option key={t.lgd_code} value={t.lgd_code}>{t.name_en}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold mb-0.5">जनपद / ब्लॉक (Block)</label>
          <select
            autoComplete="off"
            suppressHydrationWarning
            disabled={!value.districtLgd}
            value={value.blockLgd ?? ""}
            onChange={(e) =>
              onChange({
                ...value,
                blockLgd: e.target.value ? Number(e.target.value) : null,
                gpLgd: null,
                villageLgd: null,
              })
            }
            className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] disabled:opacity-50"
          >
            <option value="">-- ब्लॉक चुनें --</option>
            {blocks.map((b) => (
              <option key={b.lgd_code} value={b.lgd_code}>{b.name_en}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold mb-0.5">ग्राम पंचायत (Gram Panchayat)</label>
          <select
            autoComplete="off"
            suppressHydrationWarning
            disabled={!value.districtLgd}
            value={value.gpLgd ?? ""}
            onChange={(e) =>
              onChange({
                ...value,
                gpLgd: e.target.value ? Number(e.target.value) : null,
                villageLgd: null,
              })
            }
            className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] disabled:opacity-50"
          >
            <option value="">-- ग्राम पंचायत चुनें --</option>
            {gpsList.map((gp) => (
              <option key={gp.lgd_code} value={gp.lgd_code}>{gp.name_en}</option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="block font-semibold mb-0.5">गाँव (Village) {requiredVillage ? "*" : ""}</label>
          <select
            required={requiredVillage}
            autoComplete="off"
            suppressHydrationWarning
            disabled={!value.districtLgd}
            value={value.villageLgd ?? ""}
            onChange={(e) =>
              onChange({
                ...value,
                villageLgd: e.target.value ? Number(e.target.value) : null,
              })
            }
            className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] disabled:opacity-50"
          >
            <option value="">-- अपना गाँव चुनें ({villages.length}) --</option>
            {villages.map((v) => (
              <option key={v.lgd_code} value={v.lgd_code}>
                {v.name_hi ? `${v.name_hi} (${v.name_en})` : v.name_en}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
