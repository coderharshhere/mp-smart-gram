"use client";

import React, { useEffect, useState } from "react";
import { ShieldAlert, ExternalLink, Search, CheckCircle } from "lucide-react";
import { useApp } from "@/components/AppProvider";

export default function ComplaintsPage() {
  const { preferredVillage } = useApp();
  const [districtName, setDistrictName] = useState("");
  const [villageName, setVillageName] = useState("");
  const [category, setCategory] = useState("damaged_road");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [submittedCode, setSubmittedCode] = useState("");
  const [published, setPublished] = useState<Array<Record<string, unknown>>>([]);
  const [trackCode, setTrackCode] = useState("");
  const [tracked, setTracked] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    if (preferredVillage) {
      setDistrictName(preferredVillage.district_name_en || "");
      setVillageName(preferredVillage.name_en || "");
    }
    fetch("/api/complaints")
      .then((r) => r.json())
      .then((d) => setPublished(d.items || []));
  }, [preferredVillage]);

  const submitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/complaints", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        villageLgdCode: preferredVillage?.lgd_code ?? null,
        districtName,
        villageName,
        category,
        title,
        description,
        photoDataUrl,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setSubmittedCode(data.trackingCode);
      setTitle("");
      setDescription("");
      setPhotoDataUrl(null);
    } else {
      alert(data.error || "Error submitting complaint");
    }
  };

  return (
    <div className="space-y-6">
      <div className="card-surface p-6">
        <h1 className="text-2xl font-extrabold flex items-center gap-2 text-green-900 dark:text-green-300">
          <ShieldAlert className="w-6 h-6 text-amber-700" /> ग्राम समस्या शिकायत एवं विकास फीडबैक
        </h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          खराब सड़क, पानी की कमी, स्ट्रीट लाइट, नाली, स्वच्छता, बिजली या अधूरे निर्माण कार्य की फोटो सहित रिपोर्ट दर्ज करें।
        </p>

        <div className="mt-4 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 text-xs space-y-1.5">
          <div>
            <strong>महत्वपूर्ण नियम:</strong> इस मंच पर दर्ज शिकायतें पहले मॉडरेशन समीक्षा (Moderation Review) से गुजरती हैं। किसी व्यक्ति के विरुद्ध बिना प्रमाण आरोप स्वतः प्रकाशित नहीं किए जाते।
          </div>
          <div className="flex flex-wrap gap-3 pt-1">
            <span>आधिकारिक सरकारी शिकायत चैनल:</span>
            <a href="https://cmhelpline.mp.gov.in/" target="_blank" rel="noopener noreferrer" className="font-bold text-green-800 dark:text-green-300 inline-flex items-center gap-1 underline">
              MP CM हेल्पलाइन (181) <ExternalLink className="w-3 h-3" />
            </a>
            <a href="https://pgportal.gov.in/" target="_blank" rel="noopener noreferrer" className="font-bold text-green-800 dark:text-green-300 inline-flex items-center gap-1 underline">
              CPGRAMS (केंद्रीय पोर्टल) <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={submitComplaint} className="lg:col-span-2 card-surface p-6 space-y-4">
          <h2 className="font-bold text-lg">नई समस्या रिपोर्ट दर्ज करें</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required value={districtName} onChange={(e) => setDistrictName(e.target.value)} placeholder="जिला *" className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm" />
            <input required value={villageName} onChange={(e) => setVillageName(e.target.value)} placeholder="गाँव *" className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm" />
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm">
              <option value="damaged_road">क्षतिग्रस्त सड़क</option>
              <option value="water_shortage">पेयजल संकट</option>
              <option value="streetlight">खराब स्ट्रीट लाइट</option>
              <option value="drainage">नाली / जलभराव समस्या</option>
              <option value="sanitation">स्वच्छता / कचरा समस्या</option>
              <option value="electricity">बिजली / ट्रांसफार्मर समस्या</option>
              <option value="public_infrastructure">सार्वजनिक भवन समस्या</option>
              <option value="incomplete_work">अधूरा विकास कार्य</option>
            </select>
          </div>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="समस्या का संक्षिप्त शीर्षक *" className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm" />
          <textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="स्थान, समस्या का विवरण (व्यक्तिगत मानहानि या बिना प्रमाण नाम न लिखें)..." className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm" />

          <div>
            <label className="block text-xs font-semibold mb-1">प्रमाण फोटो संलग्न करें (वैकल्पिक, max 1 MB)</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f || f.size > 1_000_000) return;
                const r = new FileReader();
                r.onload = () => setPhotoDataUrl(String(r.result || ""));
                r.readAsDataURL(f);
              }}
              className="text-xs"
            />
          </div>

          {submittedCode && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-700" />
              <span>शिकायत मॉडरेशन के लिए दर्ज हुई! ट्रैकिंग कोड: <strong>{submittedCode}</strong></span>
            </div>
          )}

          <button type="submit" className="btn-primary text-sm">शिकायत दर्ज करें</button>
        </form>

        <div className="card-surface p-5 space-y-4">
          <h2 className="font-bold text-base flex items-center gap-2">
            <Search className="w-4 h-4 text-green-700" /> शिकायत ट्रैक करें
          </h2>
          <div className="flex gap-2">
            <input value={trackCode} onChange={(e) => setTrackCode(e.target.value)} placeholder="GRV-XXXXXX-XXXXX" className="flex-1 p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-xs" />
            <button
              type="button"
              onClick={async () => {
                const res = await fetch(`/api/complaints?trackingCode=${encodeURIComponent(trackCode)}`);
                const d = await res.json();
                setTracked(d.item);
              }}
              className="btn-primary text-xs px-3"
            >
              देखें
            </button>
          </div>
          {tracked && (
            <div className="p-3 rounded-xl bg-[var(--surface-muted)] text-xs space-y-1">
              <div><strong>{String(tracked.title)}</strong></div>
              <div>मॉडरेशन: <strong>{String(tracked.moderation_status)}</strong></div>
              <div>समाधान स्थिति: <strong>{String(tracked.resolution_status)}</strong></div>
            </div>
          )}

          <div className="pt-3 border-t border-[var(--border)]">
            <h3 className="font-bold text-sm mb-2">प्रकाशित सामुदायिक रिपोर्ट ({published.length})</h3>
            <div className="space-y-2 text-xs">
              {published.length === 0 && <p className="text-[var(--text-muted)]">अभी कोई मॉडरेटेड रिपोर्ट प्रकाशित नहीं है।</p>}
              {published.map((c) => (
                <div key={String(c.id)} className="p-2.5 rounded-lg bg-[var(--surface-muted)]">
                  <div className="font-bold">{String(c.title)}</div>
                  <div className="text-[var(--text-muted)]">{String(c.village_name)}, {String(c.district_name)} • {String(c.resolution_status)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
