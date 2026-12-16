"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Search, Mic, ExternalLink } from "lucide-react";

export default function SearchPage() {
  const [q, setQ] = useState("");
  const [data, setData] = useState<Record<string, Array<Record<string, unknown>>> | null>(null);
  const [loading, setLoading] = useState(false);

  const runSearch = async (queryStr: string) => {
    if (queryStr.trim().length < 2) {
      setData(null);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(queryStr.trim())}`);
      setData(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => runSearch(q), 260);
    return () => clearTimeout(t);
  }, [q]);

  const startVoice = () => {
    const SpeechRec =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (!SpeechRec) return alert("ब्राउज़र वॉइस सर्च उपलब्ध नहीं है।");
    const rec = new (SpeechRec as new () => {
      lang: string;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      start: () => void;
    })();
    rec.lang = "hi-IN";
    rec.onresult = (e) => {
      const txt = e.results?.[0]?.[0]?.transcript || "";
      if (txt) setQ(txt);
    };
    rec.start();
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="card-surface p-6">
        <h1 className="text-2xl font-extrabold mb-2 text-green-900 dark:text-green-300">
          स्मार्ट खोज इंजन (Universal Search)
        </h1>
        <p className="text-xs text-[var(--text-muted)] mb-4">
          किसी भी गाँव, ग्राम पंचायत, जिला, सरकारी योजना, किसान सेवा, मंडी भाव (जैसे gehu/गेहूं) या विकास कार्य को हिंदी, English या Hinglish में खोजें।
        </p>
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-5 h-5 absolute left-3.5 top-3 text-[var(--text-muted)]" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="खोजें: जैसे Sidhi, Rampur, PM-KISAN, Gehu, Bhulekh, 486661..."
              className="w-full pl-11 pr-4 py-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm"
            />
          </div>
          <button type="button" onClick={startVoice} className="p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]" title="Voice Search">
            <Mic className="w-5 h-5 text-green-700" />
          </button>
        </div>
      </div>

      {loading && <p className="text-sm">खोज जारी है...</p>}

      {data && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="card-surface p-5">
            <h2 className="font-bold mb-2">गाँव ({data.villages?.length || 0})</h2>
            <div className="space-y-2 text-xs">
              {(data.villages || []).map((v) => (
                <Link key={String(v.lgd_code)} href={`/village/${v.lgd_code}`} className="block p-2.5 rounded-lg bg-[var(--surface-muted)] hover:underline">
                  <strong>{String(v.name_hi || v.name_en)}</strong> ({String(v.name_en)}) — GP: {String(v.gp_name_en || "—")}, {String(v.district_name_en)}
                </Link>
              ))}
            </div>
          </div>

          <div className="card-surface p-5">
            <h2 className="font-bold mb-2">जिले एवं ग्राम पंचायत ({(data.districts?.length || 0) + (data.gps?.length || 0)})</h2>
            <div className="space-y-2 text-xs">
              {(data.districts || []).map((d) => (
                <Link key={String(d.lgd_code)} href={`/mp/${d.slug}`} className="block p-2.5 rounded-lg bg-[var(--surface-muted)] font-semibold">
                  जिला: {String(d.name_hi || d.name_en)} ({String(d.name_en)})
                </Link>
              ))}
              {(data.gps || []).map((g) => (
                <div key={String(g.lgd_code)} className="p-2.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
                  ग्राम पंचायत: <strong>{String(g.name_hi || g.name_en)}</strong> • ब्लॉक {String(g.block_name_en || "—")}, {String(g.district_name_en)}
                </div>
              ))}
            </div>
          </div>

          <div className="card-surface p-5">
            <h2 className="font-bold mb-2">योजनाएँ व किसान सेवाएँ ({(data.schemes?.length || 0) + (data.services?.length || 0)})</h2>
            <div className="space-y-2 text-xs">
              {(data.schemes || []).map((s) => (
                <a key={String(s.id)} href={String(s.official_url)} target="_blank" rel="noopener noreferrer" className="block p-2.5 rounded-lg bg-[var(--surface-muted)] flex justify-between items-center">
                  <span>{String(s.name_hi)}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ))}
              {(data.services || []).map((sv) => (
                <Link key={String(sv.id)} href="/kisan-seva" className="block p-2.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
                  किसान सेवा: <strong>{String(sv.name_hi)}</strong>
                </Link>
              ))}
            </div>
          </div>

          <div className="card-surface p-5">
            <h2 className="font-bold mb-2">विकास कार्य व मंडी भाव ({(data.projects?.length || 0) + (data.mandis?.length || 0)})</h2>
            <div className="space-y-2 text-xs">
              {(data.projects || []).map((p) => (
                <Link key={String(p.id)} href={`/projects/${p.id}`} className="block p-2.5 rounded-lg bg-[var(--surface-muted)]">
                  {String(p.title_hi)} ({String(p.district_name_en)})
                </Link>
              ))}
              {(data.mandis || []).map((m) => (
                <Link key={String(m.id)} href="/mandi" className="block p-2.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
                  {String(m.commodity_hi)} — {String(m.mandi_name)}: ₹{String(m.modal_price)}/क्विं.
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
