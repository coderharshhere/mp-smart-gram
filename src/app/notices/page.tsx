"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Megaphone, ExternalLink } from "lucide-react";
import { useApp } from "@/components/AppProvider";

export default function NoticesPage() {
  const { preferredVillage } = useApp();
  const [notices, setNotices] = useState<Array<Record<string, unknown>>>([]);
  const [category, setCategory] = useState("");

  useEffect(() => {
    const qs = new URLSearchParams();
    if (preferredVillage?.district_lgd_code) qs.set("districtLgd", String(preferredVillage.district_lgd_code));
    if (category) qs.set("category", category);
    fetch(`/api/notices?${qs.toString()}`)
      .then((r) => r.json())
      .then((d) => setNotices(d.items || []));
  }, [preferredVillage, category]);

  return (
    <div className="space-y-6">
      <div className="card-surface p-6">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <div>
            <h1 className="text-2xl font-extrabold flex items-center gap-2 text-green-900 dark:text-green-300">
              <Megaphone className="w-6 h-6 text-green-700" /> डिजिटल ग्राम सूचना पट्ट (Digital Village Notice Board)
            </h1>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              ग्राम सभा बैठक, कृषि व स्वास्थ्य शिविर, टीकाकरण, छात्रवृत्ति, बिजली/पानी सूचना, किसान पंजीयन एवं मंडी घोषणाएँ।
            </p>
          </div>
          <Link href="/harsh-helper?service=पंचायत प्रकाशक खाता सत्यापन" className="px-3.5 py-2 rounded-xl border border-green-700 text-xs font-semibold">
            पंचायत प्रतिनिधि सत्यापित खाता अनुरोध →
          </Link>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          {[
            ["", "सभी सूचनाएँ"],
            ["gram_sabha", "ग्राम सभा"],
            ["agri_camp", "कृषि शिविर"],
            ["health_camp", "स्वास्थ्य / टीकाकरण"],
            ["farmer_deadline", "किसान पंजीयन तिथि"],
            ["power_water", "बिजली व पानी सूचना"],
          ].map(([id, label]) => (
            <button
              key={id || "all"}
              type="button"
              onClick={() => setCategory(id)}
              className={`px-3 py-1.5 rounded-full font-semibold border ${
                category === id ? "bg-green-800 text-white border-green-800" : "border-[var(--border)] bg-[var(--surface-muted)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {notices.map((n) => (
          <div key={String(n.id)} className="card-surface p-5 space-y-2.5">
            <div className="flex justify-between items-start gap-2">
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded bg-green-100 text-green-900">
                {String(n.category)}
              </span>
              <span className="text-xs text-[var(--text-muted)]">{String(n.event_date || "नवीनतम")}</span>
            </div>
            <h2 className="font-bold text-lg">{String(n.title_hi)}</h2>
            <p className="text-sm">{String(n.body_hi)}</p>
            <div className="pt-2 border-t border-[var(--border)] text-xs text-[var(--text-muted)] flex justify-between items-center">
              <span>प्रकाशक: <strong>{String(n.publisher_name)}</strong> ({Number(n.is_verified) ? "✓ सत्यापित" : "सामान्य"})</span>
              {Boolean(n.source_url) && (
                <a href={String(n.source_url)} target="_blank" rel="noopener noreferrer" className="text-green-700 inline-flex items-center gap-1 underline">
                  स्रोत <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
