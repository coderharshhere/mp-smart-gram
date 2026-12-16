"use client";

import React from "react";
import Link from "next/link";
import { MapPin, CloudSun, Wheat, Bot, UserCheck } from "lucide-react";
import { useApp } from "./AppProvider";

export function PersonalizedHomeBanner() {
  const { mounted, currentUser, preferredVillage, needsLocationSetup } = useApp();

  if (!mounted) return null;

  if (currentUser && needsLocationSetup) {
    return (
      <section className="card-surface p-4 sm:p-5 border-2 border-amber-500 bg-amber-50/70 dark:bg-amber-950/20 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-bold text-sm sm:text-base">
            नमस्ते {currentUser.fullName}! अपना गाँव और जिला चुनें
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            आपने अभी तक अपना गाँव सहेजा नहीं है। गाँव चुनते ही मौसम, मंडी भाव, पंचायत कार्य और योजनाएँ आपके हिसाब से दिखेंगी।
          </p>
        </div>
        <Link href="/auth" className="btn-primary text-xs">
          अपना गाँव व जिला चुनें →
        </Link>
      </section>
    );
  }

  if (!preferredVillage || preferredVillage.lgd_code <= 0) return null;

  return (
    <section className="card-surface p-4 sm:p-5 border-2 border-green-700/70 bg-emerald-50/60 dark:bg-emerald-950/20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold text-green-800 dark:text-green-300 flex items-center gap-1.5">
            <UserCheck className="w-4 h-4" />
            {currentUser ? `नमस्ते ${currentUser.fullName} — आपका व्यक्तिगत डैशबोर्ड` : "आपका चयनित गाँव डैशबोर्ड"}
          </div>
          <div className="text-lg font-extrabold mt-0.5">
            {preferredVillage.name_hi || preferredVillage.name_en} ({preferredVillage.district_name_en})
          </div>
          <div className="text-xs text-[var(--text-muted)]">
            {preferredVillage.gp_name_en ? `ग्राम पंचायत: ${preferredVillage.gp_name_en} • ` : ""}
            {preferredVillage.block_name_en ? `ब्लॉक: ${preferredVillage.block_name_en} • ` : ""}
            LGD कोड: {preferredVillage.lgd_code}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <Link href={`/village/${preferredVillage.lgd_code}`} className="btn-primary text-xs">
            <MapPin className="w-3.5 h-3.5" /> मेरे गाँव का डैशबोर्ड
          </Link>
          <Link href="/weather" className="px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] font-semibold inline-flex items-center gap-1">
            <CloudSun className="w-3.5 h-3.5 text-sky-600" /> लाइव मौसम
          </Link>
          <Link href="/mandi" className="px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] font-semibold inline-flex items-center gap-1">
            <Wheat className="w-3.5 h-3.5 text-amber-700" /> जिले के मंडी भाव
          </Link>
          <Link href="/gram-mitra" className="px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] font-semibold inline-flex items-center gap-1">
            <Bot className="w-3.5 h-3.5 text-green-700" /> Gram Mitra
          </Link>
        </div>
      </div>
    </section>
  );
}
