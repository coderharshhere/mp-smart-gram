"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Phone, MessageCircle, HelpCircle, X, ArrowRight } from "lucide-react";
import { useApp } from "./AppProvider";
import { UI_TEXT } from "@/lib/i18n";

export function FloatingHarshHelper() {
  const { lang, helperConfig, preferredVillage } = useApp();
  const [open, setOpen] = useState(false);
  const t = UI_TEXT[lang];

  const brand = helperConfig?.service_name || "Harsh Computer";
  const person = helperConfig?.contact_person || "Harsh Tiwari";
  const phone = helperConfig?.contact_phone || "8435273042";
  const waPhone = helperConfig?.whatsapp_phone || `91${phone}`;

  const waText = encodeURIComponent(
    `नमस्ते ${brand}, मुझे किसान सेवा के संबंध में सहायता चाहिए।\nसेवा: सामान्य मार्गदर्शन\nजिला: ${
      preferredVillage?.district_name_en || "चयनित नहीं"
    }\nग्राम: ${preferredVillage?.name_en || "चयनित नहीं"}`
  );

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2">
      {open && (
        <div className="w-80 card-surface shadow-2xl p-4 border-2 border-green-700">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                निजी डिजिटल सहायता • सरकारी हेल्पलाइन नहीं
              </span>
              <h4 className="font-bold text-base mt-1">Harsh Helper – आपका डिजिटल साथी</h4>
              <p className="text-xs text-[var(--text-muted)]">
                {brand} • {person} ({phone})
              </p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="p-1">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <a
              href={`tel:${phone}`}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-green-700 text-white text-sm font-semibold hover:bg-green-800"
            >
              <Phone className="w-4 h-4" /> कॉल करें
            </a>
            <a
              href={`https://wa.me/${waPhone}?text=${waText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
            >
              <MessageCircle className="w-4 h-4" /> WhatsApp
            </a>
          </div>

          <Link
            href="/harsh-helper"
            onClick={() => setOpen(false)}
            className="mt-2.5 w-full flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] text-xs font-semibold hover:underline"
          >
            कॉल बैक / फॉर्म सहायता / शुल्क देखें <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-4 py-3 rounded-full bg-green-800 hover:bg-green-900 text-white shadow-xl font-bold text-sm border-2 border-amber-300"
      >
        <HelpCircle className="w-5 h-5 text-amber-300" />
        <span>{t.needHelpFloat}</span>
      </button>
    </div>
  );
}
