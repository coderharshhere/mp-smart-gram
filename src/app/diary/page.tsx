"use client";

import React, { useEffect, useState } from "react";
import { BookOpen, Download, Trash2, TrendingUp } from "lucide-react";
import { useApp } from "@/components/AppProvider";

export default function DiaryPage() {
  const { sessionToken } = useApp();
  const [entries, setEntries] = useState<Array<Record<string, unknown>>>([]);
  const [summary, setSummary] = useState({ totalExpense: 0, totalRevenue: 0, netProfit: 0, entryCount: 0 });

  const [farmName, setFarmName] = useState("मेरा मुख्य खेत");
  const [cropName, setCropName] = useState("गेहूं");
  const [season, setSeason] = useState<"Kharif" | "Rabi" | "Zaid">("Rabi");
  const [areaAcres, setAreaAcres] = useState("2");
  const [sowingDate, setSowingDate] = useState("2026-11-15");
  const [seedCost, setSeedCost] = useState("3000");
  const [fertilizerCost, setFertilizerCost] = useState("4500");
  const [irrigationCost, setIrrigationCost] = useState("2000");
  const [laborCost, setLaborCost] = useState("4000");
  const [machineryCost, setMachineryCost] = useState("3500");
  const [harvestQuintals, setHarvestQuintals] = useState("32");
  const [sellingPrice, setSellingPrice] = useState("2550");
  const [notes, setNotes] = useState("");

  const loadDiary = async () => {
    if (!sessionToken) return;
    const res = await fetch(`/api/diary?sessionToken=${encodeURIComponent(sessionToken)}`);
    const data = await res.json();
    setEntries(data.entries || []);
    setSummary(data.summary || { totalExpense: 0, totalRevenue: 0, netProfit: 0, entryCount: 0 });
  };

  useEffect(() => {
    loadDiary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionToken]);

  const addEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/diary", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionToken,
        farmName,
        cropName,
        season,
        areaAcres: Number(areaAcres),
        sowingDate,
        seedCost: Number(seedCost || 0),
        fertilizerCost: Number(fertilizerCost || 0),
        irrigationCost: Number(irrigationCost || 0),
        laborCost: Number(laborCost || 0),
        machineryCost: Number(machineryCost || 0),
        otherCost: 0,
        harvestQuintals: Number(harvestQuintals || 0),
        sellingPricePerQuintal: Number(sellingPrice || 0),
        notes,
      }),
    });
    if (res.ok) {
      setNotes("");
      loadDiary();
    }
  };

  const exportCsv = () => {
    const header = "Farm,Crop,Season,Acres,SowingDate,TotalExpense,Revenue,NetProfit\n";
    const rows = entries
      .map(
        (e) =>
          `"${e.farm_name}","${e.crop_name}","${e.season}",${e.area_acres},"${e.sowing_date}",${e.totalExpense},${e.computedRevenue},${e.netProfit}`
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "kisan-digital-diary.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="card-surface p-6">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <div>
            <h1 className="text-2xl font-extrabold flex items-center gap-2 text-green-900 dark:text-green-300">
              <BookOpen className="w-6 h-6 text-green-700" /> किसान डिजिटल डायरी (Farmer Digital Diary)
            </h1>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              बुवाई, सिंचाई, खाद, मजदूरी, मशीन खर्च और उपज बिक्री दर्ज करें — स्वचालित लाभ-हानि (P&L) गणना प्राप्त करें।
            </p>
          </div>
          <button type="button" onClick={exportCsv} disabled={entries.length === 0} className="px-4 py-2.5 rounded-xl border border-[var(--border)] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50">
            <Download className="w-4 h-4" /> CSV रिपोर्ट डाउनलोड
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-[var(--surface-muted)]">
            <div className="text-xs text-[var(--text-muted)]">कुल लागत (Total Expense)</div>
            <div className="text-xl font-extrabold text-amber-800 dark:text-amber-300 mt-1">₹{summary.totalExpense.toLocaleString("en-IN")}</div>
          </div>
          <div className="p-4 rounded-xl bg-[var(--surface-muted)]">
            <div className="text-xs text-[var(--text-muted)]">कुल आय (Total Revenue)</div>
            <div className="text-xl font-extrabold mt-1">₹{summary.totalRevenue.toLocaleString("en-IN")}</div>
          </div>
          <div className="p-4 rounded-xl bg-[var(--surface-muted)]">
            <div className="text-xs text-[var(--text-muted)] flex items-center gap-1"><TrendingUp className="w-3.5 h-3.5" /> शुद्ध लाभ / हानि (Net P&L)</div>
            <div className={`text-xl font-extrabold mt-1 ${summary.netProfit >= 0 ? "text-green-700 dark:text-green-300" : "text-red-600"}`}>
              ₹{summary.netProfit.toLocaleString("en-IN")}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={addEntry} className="card-surface p-5 space-y-3 text-sm">
          <h2 className="font-bold text-base">नया फसल हिसाब जोड़ें</h2>
          <input required value={farmName} onChange={(e) => setFarmName(e.target.value)} placeholder="खेत का नाम" className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]" />
          <div className="grid grid-cols-2 gap-2">
            <input required value={cropName} onChange={(e) => setCropName(e.target.value)} placeholder="फसल" className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]" />
            <select value={season} onChange={(e) => setSeason(e.target.value as "Kharif" | "Rabi" | "Zaid")} className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]">
              <option value="Rabi">रबी (Rabi)</option>
              <option value="Kharif">खरीफ (Kharif)</option>
              <option value="Zaid">जायद (Zaid)</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div><label className="font-semibold">रकबा (एकड़)</label><input type="number" step="0.1" value={areaAcres} onChange={(e) => setAreaAcres(e.target.value)} className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]" /></div>
            <div><label className="font-semibold">बुवाई तिथि</label><input type="date" value={sowingDate} onChange={(e) => setSowingDate(e.target.value)} className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]" /></div>
            <div><label className="font-semibold">बीज खर्च (₹)</label><input type="number" value={seedCost} onChange={(e) => setSeedCost(e.target.value)} className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]" /></div>
            <div><label className="font-semibold">खाद/उर्वरक (₹)</label><input type="number" value={fertilizerCost} onChange={(e) => setFertilizerCost(e.target.value)} className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]" /></div>
            <div><label className="font-semibold">सिंचाई खर्च (₹)</label><input type="number" value={irrigationCost} onChange={(e) => setIrrigationCost(e.target.value)} className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]" /></div>
            <div><label className="font-semibold">मजदूरी (₹)</label><input type="number" value={laborCost} onChange={(e) => setLaborCost(e.target.value)} className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]" /></div>
            <div><label className="font-semibold">ट्रैक्टर/मशीन (₹)</label><input type="number" value={machineryCost} onChange={(e) => setMachineryCost(e.target.value)} className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]" /></div>
            <div><label className="font-semibold">उपज (क्विंटल)</label><input type="number" step="0.1" value={harvestQuintals} onChange={(e) => setHarvestQuintals(e.target.value)} className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]" /></div>
            <div className="col-span-2"><label className="font-semibold">बिक्री भाव (₹/क्विंटल)</label><input type="number" value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]" /></div>
          </div>
          <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="मौसमी नोट्स / सिंचाई तारीख..." className="w-full p-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-xs" />
          <button type="submit" className="btn-primary w-full text-sm">डायरी में जोड़ें</button>
        </form>

        <div className="lg:col-span-2 card-surface p-5 space-y-3">
          <h2 className="font-bold text-base">आपका फसल-वार रिकॉर्ड ({entries.length})</h2>
          {entries.length === 0 && <p className="text-sm text-[var(--text-muted)]">अभी कोई रिकॉर्ड नहीं है। बाईं ओर फॉर्म भरकर अपना फसल हिसाब जोड़ें।</p>}
          {entries.map((e) => (
            <div key={String(e.id)} className="p-4 rounded-xl bg-[var(--surface-muted)] flex flex-wrap justify-between items-center gap-3 text-xs sm:text-sm">
              <div>
                <div className="font-bold">{String(e.crop_name)} — {String(e.farm_name)} ({String(e.season)}, {String(e.area_acres)} एकड़)</div>
                <div className="text-xs text-[var(--text-muted)] mt-0.5">
                  बुवाई: {String(e.sowing_date || "—")} • लागत: ₹{Number(e.totalExpense).toLocaleString("en-IN")} • आय: ₹{Number(e.computedRevenue).toLocaleString("en-IN")}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className={`font-extrabold ${Number(e.netProfit) >= 0 ? "text-green-800 dark:text-green-300" : "text-red-600"}`}>
                  {Number(e.netProfit) >= 0 ? "+" : ""}₹{Number(e.netProfit).toLocaleString("en-IN")}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`/api/diary?id=${e.id}&sessionToken=${encodeURIComponent(sessionToken)}`, { method: "DELETE" });
                    loadDiary();
                  }}
                  aria-label="Delete"
                  className="text-red-600 p-1"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
