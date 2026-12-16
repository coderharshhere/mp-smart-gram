"use client";

import React, { useEffect, useState } from "react";
import { Phone, MessageCircle, Mic, Calendar, Search, CheckCircle, ShieldAlert } from "lucide-react";
import { useApp } from "@/components/AppProvider";

export default function HarshHelperPage() {
  const { helperConfig, preferredVillage } = useApp();
  const [serviceType, setServiceType] = useState("किसान सेवा / ऑनलाइन फॉर्म सहायता");
  const [requestMode, setRequestMode] = useState("help_form");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [district, setDistrict] = useState("");
  const [village, setVillage] = useState("");
  const [preferredTime, setPreferredTime] = useState("");
  const [description, setDescription] = useState("");
  const [consentWa, setConsentWa] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [trackingResult, setTrackingResult] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState("");

  const [trackQuery, setTrackQuery] = useState("");
  const [trackedItem, setTrackedItem] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const svc = params.get("service");
    if (svc) setServiceType(svc);
    if (preferredVillage) {
      setDistrict(preferredVillage.district_name_en || "");
      setVillage(preferredVillage.name_en || "");
    }
  }, [preferredVillage]);

  const brand = helperConfig?.service_name || "Harsh Computer";
  const person = helperConfig?.contact_person || "Harsh Tiwari";
  const contactPhone = helperConfig?.contact_phone || "8435273042";
  const waPhone = helperConfig?.whatsapp_phone || `91${contactPhone}`;

  const waMessage = consentWa
    ? `नमस्ते ${brand}, मुझे किसान सेवा के संबंध में सहायता चाहिए।\n\nसेवा: ${serviceType}\nजिला: ${
        district || "चयनित नहीं"
      }\nग्राम: ${village || "चयनित नहीं"}\nसमस्या: ${description || "कृपया मार्गदर्शन प्रदान करें।"}`
    : `नमस्ते ${brand}, मुझे डिजिटल सहायता के संबंध में बात करनी है।`;

  const handleVoiceDescribe = () => {
    const SpeechRec =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (!SpeechRec) return alert("ब्राउज़र वॉइस इनपुट उपलब्ध नहीं है।");
    const rec = new (SpeechRec as new () => {
      lang: string;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      start: () => void;
    })();
    rec.lang = "hi-IN";
    rec.onresult = (e) => {
      const text = e.results?.[0]?.[0]?.transcript || "";
      if (text) setDescription((prev) => `${prev} ${text}`.trim());
    };
    rec.start();
  };

  const submitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg("");
    setTrackingResult("");
    try {
      const res = await fetch("/api/helper", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requesterName: name,
          requesterPhone: phone,
          districtName: district,
          villageName: village,
          villageLgdCode: preferredVillage?.lgd_code ?? null,
          serviceType,
          requestMode,
          description,
          preferredTime,
          agreedFeeNote: "Transparent service fee discussed before paid work",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit");
      setTrackingResult(data.trackingCode);
      setDescription("");
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const lookupTracking = async () => {
    if (!trackQuery.trim()) return;
    const isPhone = /^[6-9]\d{9}$/.test(trackQuery.trim());
    const res = await fetch(
      `/api/helper?${isPhone ? `phone=${trackQuery.trim()}` : `trackingCode=${encodeURIComponent(trackQuery.trim())}`}`
    );
    const data = await res.json();
    setTrackedItem(data.item || data.items?.[0] || null);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Identity & Direct Actions */}
      <div className="card-surface p-6 border-2 border-amber-500/80">
        <div className="flex flex-col md:flex-row justify-between gap-4">
          <div>
            <span className="inline-block text-xs font-bold px-3 py-1 rounded-full bg-amber-100 text-amber-950">
              स्वतंत्र निजी सहायता सेवा (Independent Private Assistance) — सरकारी हेल्पलाइन नहीं
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold mt-2 text-green-900 dark:text-green-300">
              Harsh Helper – आपका डिजिटल साथी
            </h1>
            <p className="text-sm mt-1">
              सेवा केंद्र: <strong>{brand}</strong> • संपर्क व्यक्ति: <strong>{person}</strong> • मोबाइल:{" "}
              <strong>{contactPhone}</strong>
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              कार्य समय: {helperConfig?.working_hours || "सोमवार - शनिवार: सुबह 9:00 से शाम 7:00 बजे तक"} • स्थिति:{" "}
              <strong className="text-green-700">{helperConfig?.is_available ? "उपलब्ध" : "सीमित उपलब्धता"}</strong>
            </p>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0">
            <a
              href={`tel:${contactPhone}`}
              className="px-5 py-3 rounded-xl bg-green-700 text-white font-bold text-sm inline-flex items-center justify-center gap-2 hover:bg-green-800"
            >
              <Phone className="w-5 h-5" /> सीधा कॉल करें ({contactPhone})
            </a>
            <a
              href={`https://wa.me/${waPhone}?text=${encodeURIComponent(waMessage)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-3 rounded-xl bg-emerald-600 text-white font-bold text-sm inline-flex items-center justify-center gap-2 hover:bg-emerald-700"
            >
              <MessageCircle className="w-5 h-5" /> WhatsApp चैट शुरू करें
            </a>
          </div>
        </div>

        <label className="mt-3 flex items-center gap-2 text-xs text-[var(--text-muted)] cursor-pointer">
          <input type="checkbox" checked={consentWa} onChange={(e) => setConsentWa(e.target.checked)} />
          WhatsApp संदेश में मेरी चुनी हुई सेवा, जिला और गाँव का नाम स्वतः जोड़ने की सहमति दें।
        </label>
      </div>

      {/* Transparent Fee Schedule */}
      <div className="card-surface p-5">
        <h2 className="font-bold text-lg mb-3">पारदर्शी सेवा शुल्क तालिका (Transparent Service Charges)</h2>
        <p className="text-xs text-[var(--text-muted)] mb-3">
          {helperConfig?.disclaimer_hi ||
            "वेबसाइट पर सभी सरकारी योजनाओं व पोर्टल की जानकारी निःशुल्क है। केवल निजी फॉर्म भरने/दस्तावेज़ सहायता सेवा लेने से पहले शुल्क स्पष्ट रूप से बताया जाता है।"}
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm">
          {(helperConfig?.fee_schedule || []).map((f, i) => (
            <div key={i} className="p-3.5 rounded-xl bg-[var(--surface-muted)] flex justify-between items-start gap-2">
              <div>
                <div className="font-bold">{f.service}</div>
                <div className="text-xs text-[var(--text-muted)]">{f.note}</div>
              </div>
              <span className="font-extrabold text-green-800 dark:text-green-300 shrink-0">{f.fee}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Help / Callback / Appointment Form + Tracking */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={submitRequest} className="lg:col-span-2 card-surface p-6 space-y-4">
          <h2 className="font-bold text-lg">सहायता / कॉलबैक / अपॉइंटमेंट अनुरोध दर्ज करें</h2>

          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-300 text-xs flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 text-red-700 mt-0.5" />
            <span>सुरक्षा चेतावनी: इस फॉर्म में कभी भी आधार नंबर, OTP, पिन या बैंक पासवर्ड न लिखें।</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">आपका नाम *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="पूरा नाम"
                className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">10 अंकों का मोबाइल नंबर *</label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="उदा. 98XXXXXXXX"
                className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">अनुरोध का प्रकार</label>
              <select
                value={requestMode}
                onChange={(e) => setRequestMode(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm"
              >
                <option value="callback">कॉलबैक अनुरोध (Request Callback)</option>
                <option value="help_form">ऑनलाइन फॉर्म सहायता (Help Request)</option>
                <option value="document">दस्तावेज़ सहायता (Document Inquiry)</option>
                <option value="appointment">केंद्र अपॉइंटमेंट (Appointment)</option>
                <option value="voice_note">आवाज़ द्वारा समस्या विवरण</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">सेवा चुनें</label>
              <select
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm"
              >
                {(helperConfig?.services || [serviceType]).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">जिला</label>
              <input
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="जिला का नाम"
                className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">गाँव</label>
              <input
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                placeholder="गाँव का नाम"
                className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> कॉल / अपॉइंटमेंट का पसंदीदा समय (वैकल्पिक)
            </label>
            <input
              value={preferredTime}
              onChange={(e) => setPreferredTime(e.target.value)}
              placeholder="जैसे: कल सुबह 11 बजे"
              className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm"
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="text-xs font-semibold">अपनी समस्या या आवश्यकता लिखें *</label>
              <button
                type="button"
                onClick={handleVoiceDescribe}
                className="text-xs text-green-700 font-semibold inline-flex items-center gap-1"
              >
                <Mic className="w-3.5 h-3.5" /> बोलकर लिखें (Voice)
              </button>
            </div>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="अपनी समस्या सरल भाषा में बताएं..."
              className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm"
            />
          </div>

          {errorMsg && <p className="text-xs text-red-600 font-semibold">{errorMsg}</p>}
          {trackingResult && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-sm flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-emerald-700" />
              <span>
                आपका अनुरोध सफलतापूर्वक दर्ज हो गया! ट्रैकिंग कोड: <strong>{trackingResult}</strong>
              </span>
            </div>
          )}

          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? "भेजा जा रहा है..." : "सहायता अनुरोध भेजें"}
          </button>
        </form>

        {/* Tracking Box */}
        <div className="card-surface p-5 space-y-4">
          <h2 className="font-bold text-base flex items-center gap-2">
            <Search className="w-4 h-4 text-green-700" /> अनुरोध स्थिति ट्रैक करें
          </h2>
          <div className="flex gap-2">
            <input
              value={trackQuery}
              onChange={(e) => setTrackQuery(e.target.value)}
              placeholder="ट्रैकिंग कोड (HH-...) या मोबाइल नंबर"
              className="flex-1 p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-xs"
            />
            <button type="button" onClick={lookupTracking} className="btn-primary text-xs px-3">
              खोजें
            </button>
          </div>
          {trackedItem && (
            <div className="p-3.5 rounded-xl bg-[var(--surface-muted)] text-xs space-y-1.5">
              <div><strong>कोड:</strong> {String(trackedItem.tracking_code)}</div>
              <div><strong>सेवा:</strong> {String(trackedItem.service_type)}</div>
              <div><strong>स्थिति:</strong> <span className="px-2 py-0.5 rounded bg-green-100 text-green-900 font-bold">{String(trackedItem.status)}</span></div>
              {Boolean(trackedItem.admin_notes) && <div><strong>टिप्पणी:</strong> {String(trackedItem.admin_notes)}</div>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
