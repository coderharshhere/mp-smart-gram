"use client";

import React, { useEffect, useState } from "react";
import { Bell, CheckCircle, BellOff } from "lucide-react";
import { useApp } from "@/components/AppProvider";

const NOTIF_CATEGORIES = [
  { id: "scheme_deadlines", label: "सरकारी योजना अंतिम तिथियाँ" },
  { id: "farmer_registration", label: "किसान पंजीयन एवं e-Uparjan तिथियाँ" },
  { id: "mandi_prices", label: "मंडी भाव परिवर्तन अलर्ट" },
  { id: "weather_warnings", label: "लू, पाला व भारी वर्षा चेतावनी" },
  { id: "village_updates", label: "गाँव विकास कार्य व नए प्रोजेक्ट" },
  { id: "diary_reminders", label: "फसल सिंचाई व डायरी अनुस्मारक" },
  { id: "scholarships", label: "छात्रवृत्ति एवं भर्ती सूचनाएँ" },
  { id: "support_updates", label: "Harsh Helper अनुरोध स्थिति अपडेट" },
];

export default function NotificationsPage() {
  const { sessionToken, preferredVillage } = useApp();
  const [selected, setSelected] = useState<string[]>(["scheme_deadlines", "weather_warnings", "mandi_prices"]);
  const [channel, setChannel] = useState<"web_push" | "whatsapp">("web_push");
  const [waNumber, setWaNumber] = useState("");
  const [activeSub, setActiveSub] = useState<Record<string, unknown> | null>(null);
  const [waConfigured, setWaConfigured] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  const load = async () => {
    if (!sessionToken) return;
    const res = await fetch(`/api/notifications?sessionToken=${encodeURIComponent(sessionToken)}`);
    const d = await res.json();
    setActiveSub(d.subscription);
    setWaConfigured(Boolean(d.whatsappBusinessConfigured));
    if (d.subscription?.categories) setSelected(d.subscription.categories);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionToken]);

  const toggleCat = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const saveSub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (channel === "web_push" && "Notification" in window && Notification.permission === "default") {
      await Notification.requestPermission().catch(() => {});
    }
    const res = await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionToken,
        villageLgdCode: preferredVillage?.lgd_code ?? null,
        channel,
        whatsappNumber: waNumber,
        categories: selected,
      }),
    });
    if (res.ok) {
      setStatusMsg("आपकी अलर्ट प्राथमिकताएँ सहेजी गईं!");
      load();
    }
  };

  const unsubscribeAll = async () => {
    await fetch(`/api/notifications?sessionToken=${encodeURIComponent(sessionToken)}`, { method: "DELETE" });
    setActiveSub(null);
    setStatusMsg("सभी अलर्ट बंद (Unsubscribe) कर दिए गए हैं।");
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="card-surface p-6">
        <h1 className="text-2xl font-extrabold flex items-center gap-2 text-green-900 dark:text-green-300">
          <Bell className="w-6 h-6 text-green-700" /> स्वैच्छिक अलर्ट एवं सूचना प्रणाली (Opt-In Notifications)
        </h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          अपनी पसंद के अनुसार योजना, मंडी, मौसम व गाँव अपडेट चुनें। आप कभी भी एक क्लिक में Unsubscribe कर सकते हैं।
        </p>

        <form onSubmit={saveSub} className="mt-5 space-y-4">
          <div>
            <div className="text-xs font-bold mb-2">अलर्ट श्रेणियाँ चुनें:</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm">
              {NOTIF_CATEGORIES.map((c) => (
                <label key={c.id} className="p-3 rounded-xl bg-[var(--surface-muted)] flex items-center gap-2.5 cursor-pointer">
                  <input type="checkbox" checked={selected.includes(c.id)} onChange={() => toggleCat(c.id)} />
                  <span>{c.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <label className="block text-xs font-semibold mb-1">सूचना माध्यम (Channel)</label>
              <select value={channel} onChange={(e) => setChannel(e.target.value as "web_push" | "whatsapp")} className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]">
                <option value="web_push">ब्राउज़र पुश नोटिफिकेशन (Web Push)</option>
                <option value="whatsapp">WhatsApp Business अलर्ट</option>
              </select>
            </div>
            {channel === "whatsapp" && (
              <div>
                <label className="block text-xs font-semibold mb-1">WhatsApp नंबर</label>
                <input value={waNumber} onChange={(e) => setWaNumber(e.target.value)} placeholder="10 अंकों का नंबर" className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]" />
                {!waConfigured && (
                  <p className="text-[11px] text-amber-800 mt-1">
                    नोट: WhatsApp Cloud API क्रेडेंशियल सेट न होने पर प्राथमिकता सहेजी जाएगी और सीधे WhatsApp चैट उपलब्ध रहेगा।
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={selected.length === 0} className="btn-primary text-sm">
              अलर्ट सक्रिय करें
            </button>
            {activeSub && (
              <button type="button" onClick={unsubscribeAll} className="px-4 py-2.5 rounded-xl border border-red-400 text-red-700 text-sm font-semibold inline-flex items-center gap-1.5">
                <BellOff className="w-4 h-4" /> Unsubscribe करें
              </button>
            )}
          </div>

          {statusMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-700" />
              <span>{statusMsg}</span>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
