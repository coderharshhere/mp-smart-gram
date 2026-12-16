"use client";

import React, { useEffect, useState } from "react";
import { Map as MapIcon, PlusCircle, CheckCircle } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { InteractiveMap } from "@/components/InteractiveMap";

const POI_CATEGORIES = [
  { id: "", label: "सभी स्थान" },
  { id: "school", label: "सरकारी विद्यालय" },
  { id: "anganwadi", label: "आंगनवाड़ी केंद्र" },
  { id: "panchayat_bhawan", label: "पंचायत भवन" },
  { id: "hospital", label: "अस्पताल / PHC" },
  { id: "water_tank", label: "पानी की टंकी" },
  { id: "pond", label: "तालाब / जल स्रोत" },
  { id: "ration_shop", label: "राशन दुकान" },
  { id: "bank", label: "बैंक / किओस्क" },
  { id: "agri_center", label: "कृषि सेवा केंद्र" },
  { id: "mandi", label: "मंडी" },
  { id: "project", label: "विकास परियोजना स्थल" },
];

export default function MapPage() {
  const { preferredVillage } = useApp();
  const [pois, setPois] = useState<Array<Record<string, unknown>>>([]);
  const [category, setCategory] = useState("");
  const [newCat, setNewCat] = useState("school");
  const [nameHi, setNameHi] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [lat, setLat] = useState(Number(preferredVillage?.latitude || 23.2599));
  const [lon, setLon] = useState(Number(preferredVillage?.longitude || 77.4126));
  const [submittedMsg, setSubmittedMsg] = useState("");

  const loadPois = () => {
    const qs = new URLSearchParams();
    if (preferredVillage?.lgd_code) qs.set("villageLgd", String(preferredVillage.lgd_code));
    if (preferredVillage?.district_lgd_code) qs.set("districtLgd", String(preferredVillage.district_lgd_code));
    if (category) qs.set("category", category);
    qs.set("liveOsm", "true");
    qs.set("lat", String(preferredVillage?.latitude || lat));
    qs.set("lon", String(preferredVillage?.longitude || lon));
    fetch(`/api/map-pois?${qs.toString()}`)
      .then((r) => r.json())
      .then((d) => setPois(d.items || []));
  };

  useEffect(() => {
    loadPois();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preferredVillage, category]);

  const submitPoi = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/map-pois", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        villageLgdCode: preferredVillage?.lgd_code ?? null,
        districtLgdCode: preferredVillage?.district_lgd_code ?? 417,
        category: newCat,
        nameHi,
        nameEn: nameEn || nameHi,
        latitude: Number(lat),
        longitude: Number(lon),
        address: preferredVillage ? `${preferredVillage.name_en}, ${preferredVillage.district_name_en}` : "Madhya Pradesh",
      }),
    });
    if (res.ok) {
      setSubmittedMsg("स्थान सुझाव मॉडरेशन समीक्षा (Pending Review) के लिए सहेजा गया। सत्यापन के बाद नक्शे पर दिखेगा।");
      setNameHi("");
      setNameEn("");
    }
  };

  const markers = pois.map((p) => ({
    id: String(p.id),
    title: String(p.name_hi || p.name_en),
    subtitle: `${String(p.category)} (${String(p.source_org)})`,
    lat: Number(p.latitude),
    lon: Number(p.longitude),
  }));

  return (
    <div className="space-y-6">
      <div className="card-surface p-6">
        <h1 className="text-2xl font-extrabold flex items-center gap-2 text-green-900 dark:text-green-300">
          <MapIcon className="w-6 h-6 text-green-700" /> ग्राम मानचित्र एवं सार्वजनिक सुविधाएँ (OSM + Leaflet)
        </h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          स्कूल, आंगनवाड़ी, पंचायत भवन, अस्पताल, पेयजल टंकी, तालाब, राशन दुकान, बैंक एवं मंडी स्थान देखें या नए स्थान का सुझाव दें।
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {POI_CATEGORIES.map((c) => (
            <button
              key={c.id || "all"}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                category === c.id ? "bg-green-800 text-white border-green-800" : "border-[var(--border)] bg-[var(--surface-muted)]"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card-surface p-4">
          <InteractiveMap
            centerLat={lat}
            centerLon={lon}
            zoom={12}
            markers={markers}
            onMapClick={(la, lo) => {
              setLat(la);
              setLon(lo);
            }}
            heightClass="h-[430px]"
          />
          <p className="text-xs text-[var(--text-muted)] mt-2">
            सुझाव जोड़ने के लिए नक्शे पर उस स्थान पर क्लिक करें — अक्षांश/देशांतर स्वतः भर जाएंगे।
          </p>
        </div>

        <form onSubmit={submitPoi} className="card-surface p-5 space-y-3">
          <h2 className="font-bold text-base flex items-center gap-2">
            <PlusCircle className="w-4 h-4 text-green-700" /> नया सार्वजनिक स्थान जोड़ें / सुधार सुझाएं
          </h2>
          <div>
            <label className="block text-xs font-semibold mb-1">श्रेणी (Category)</label>
            <select
              value={newCat}
              onChange={(e) => setNewCat(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm"
            >
              {POI_CATEGORIES.filter((c) => c.id).map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">स्थान का नाम (हिंदी) *</label>
            <input
              required
              value={nameHi}
              onChange={(e) => setNameHi(e.target.value)}
              placeholder="जैसे: शासकीय प्राथमिक विद्यालय"
              className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">नाम (English - वैकल्पिक)</label>
            <input
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="font-semibold">Latitude</label>
              <input type="number" step="0.000001" value={lat} onChange={(e) => setLat(Number(e.target.value))} className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]" />
            </div>
            <div>
              <label className="font-semibold">Longitude</label>
              <input type="number" step="0.000001" value={lon} onChange={(e) => setLon(Number(e.target.value))} className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]" />
            </div>
          </div>
          <button type="submit" className="btn-primary w-full text-sm">समीक्षा के लिए भेजें</button>
          {submittedMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-xs flex items-start gap-1.5">
              <CheckCircle className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{submittedMsg}</span>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
