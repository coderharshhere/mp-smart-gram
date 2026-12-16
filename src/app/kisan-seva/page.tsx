"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Landmark, ExternalLink, ShieldAlert, CheckCircle2, HelpCircle } from "lucide-react";

export default function KisanSevaPage() {
  const [services, setServices] = useState<Array<Record<string, unknown>>>([]);
  const [category, setCategory] = useState("");
  const [securityNotice, setSecurityNotice] = useState("");

  useEffect(() => {
    fetch(`/api/kisan-seva${category ? `?category=${encodeURIComponent(category)}` : ""}`)
      .then((r) => r.json())
      .then((d) => {
        setServices(d.services || []);
        setSecurityNotice(d.securityNotice || "");
      });
  }, [category]);

  const categories = ["", "PM-KISAN", "Registry", "Procurement", "Land Records", "Credit", "Insurance", "Agriculture", "Subsidy", "Irrigation", "Infrastructure", "Inputs"];

  return (
    <div className="space-y-6">
      <div className="card-surface p-6">
        <h1 className="text-2xl font-extrabold flex items-center gap-2 text-green-900 dark:text-green-300">
          <Landmark className="w-6 h-6 text-green-700" /> किसान सेवा केंद्र (All-in-One Farmer Service Center)
        </h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          PM-KISAN, फार्मर आईडी, MP ई-उपार्जन, MP भूलेख खसरा-खतौनी B-1, KCC, फसल बीमा, मृदा स्वास्थ्य कार्ड एवं सब्सिडी के सीधे आधिकारिक लिंक व सरल हिंदी चरण।
        </p>

        {securityNotice && (
          <div className="mt-4 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-300 text-xs sm:text-sm flex items-start gap-2">
            <ShieldAlert className="w-5 h-5 shrink-0 text-red-700 mt-0.5" />
            <span>{securityNotice}</span>
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat || "all"}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                category === cat
                  ? "bg-green-800 text-white border-green-800"
                  : "border-[var(--border)] bg-[var(--surface-muted)]"
              }`}
            >
              {cat || "सभी सेवाएँ"}
            </button>
          ))}
        </div>
      </div>

      <div id="land-records" className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {services.map((s) => (
          <div key={String(s.id)} className="card-surface p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-green-100 text-green-900">
                    {String(s.category)}
                  </span>
                  <h2 className="font-bold text-lg mt-1">{String(s.name_hi)}</h2>
                  <div className="text-xs text-[var(--text-muted)]">{String(s.name_en)}</div>
                </div>
              </div>

              <p className="text-sm">{String(s.description_hi)}</p>

              <div className="p-3 rounded-xl bg-[var(--surface-muted)]">
                <div className="text-xs font-bold mb-1.5">सरल हिंदी चरण (Step-by-Step Guide):</div>
                <ol className="space-y-1 text-xs">
                  {(s.steps_hi as string[]).map((step, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-green-700 shrink-0 mt-0.5" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="text-xs">
                <strong>आवश्यक दस्तावेज़:</strong> {(s.required_docs as string[]).join(" • ")}
              </div>

              <div className="text-[11px] text-amber-800 dark:text-amber-300">{String(s.disclaimer_hi)}</div>
              {Boolean(s.helper_fee_note) && (
                <div className="text-[11px] text-[var(--text-muted)]">
                  Harsh Helper निजी सहायता शुल्क जानकारी: {String(s.helper_fee_note)}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[var(--border)] flex flex-wrap gap-2">
              <a
                href={String(s.official_url)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary text-xs"
              >
                आधिकारिक सरकारी पोर्टल खोलें <ExternalLink className="w-3.5 h-3.5" />
              </a>
              {Number(s.can_request_helper) === 1 && (
                <Link
                  href={`/harsh-helper?service=${encodeURIComponent(String(s.name_hi))}`}
                  className="px-3 py-2.5 rounded-xl border border-[var(--border)] text-xs font-semibold inline-flex items-center gap-1"
                >
                  <HelpCircle className="w-3.5 h-3.5" /> सहायता अनुरोध भेजें
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
