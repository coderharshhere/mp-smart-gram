"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Menu, X, Moon, Sun, WifiOff, Wifi, Search, MapPin, ShieldCheck, UserCircle } from "lucide-react";
import { useApp } from "./AppProvider";
import { UI_TEXT } from "@/lib/i18n";

export function Navbar() {
  const {
    mounted,
    lang,
    setLang,
    darkMode,
    toggleDarkMode,
    lowBandwidth,
    toggleLowBandwidth,
    preferredVillage,
    currentUser,
  } = useApp();
  const [open, setOpen] = useState(false);
  const t = UI_TEXT[lang];

  const links = [
    { href: "/", label: t.nav.home },
    { href: "/gram-mitra", label: t.nav.gramMitra },
    { href: "/kisan-seva", label: t.nav.kisanSeva },
    { href: "/mandi", label: t.nav.mandi },
    { href: "/weather", label: t.nav.weather },
    { href: "/schemes", label: t.nav.schemes },
    { href: "/harsh-helper", label: t.nav.harshHelper },
    { href: "/search", label: "खोज (Search)" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur">
      <div className="bg-[var(--primary)] text-white dark:text-green-950 px-3 py-1.5 text-xs flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">{t.independentNotice}</span>
        <div className="flex items-center gap-2">
          {mounted && preferredVillage && preferredVillage.lgd_code > 0 && (
            <Link
              href={`/village/${preferredVillage.lgd_code}`}
              className="inline-flex items-center gap-1 bg-white/15 dark:bg-black/15 px-2 py-0.5 rounded font-semibold hover:underline"
            >
              <MapPin className="w-3.5 h-3.5" />
              {preferredVillage.name_hi || preferredVillage.name_en} ({preferredVillage.district_name_en})
            </Link>
          )}
          {mounted && (
            <Link
              href="/auth"
              className="inline-flex items-center gap-1 bg-white/15 dark:bg-black/15 px-2 py-0.5 rounded font-semibold hover:underline"
            >
              <UserCircle className="w-3.5 h-3.5" />
              {currentUser ? currentUser.fullName.split(" ")[0] : "लॉगिन / पंजीयन"}
            </Link>
          )}
          <select
            aria-label="Language selector"
            autoComplete="off"
            suppressHydrationWarning
            value={lang}
            onChange={(e) => setLang(e.target.value as "hi" | "en" | "hinglish")}
            className="bg-white/20 dark:bg-black/20 rounded px-1.5 py-0.5 text-xs font-semibold outline-none"
          >
            <option value="hi" className="text-black">हिंदी</option>
            <option value="en" className="text-black">English</option>
            <option value="hinglish" className="text-black">Hinglish</option>
          </select>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-green-800 text-amber-100 flex items-center justify-center font-extrabold text-sm shadow-sm">
            MP
          </div>
          <div>
            <div className="font-bold text-base sm:text-lg leading-tight text-green-900 dark:text-green-300">
              {t.brandTitle}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] hidden sm:block">{t.tagline}</div>
          </div>
        </Link>

        <nav className="hidden lg:flex items-center gap-1 text-sm font-medium">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="px-2.5 py-2 rounded-lg hover:bg-[var(--surface-muted)] transition-colors"
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleLowBandwidth}
            title={t.lowBandwidth}
            suppressHydrationWarning
            className={`px-2.5 py-2 rounded-lg border border-[var(--border)] text-xs font-medium inline-flex items-center gap-1 ${
              mounted && lowBandwidth ? "bg-amber-100 text-amber-900 border-amber-400" : "bg-[var(--surface)]"
            }`}
          >
            {mounted && lowBandwidth ? <WifiOff className="w-4 h-4" /> : <Wifi className="w-4 h-4" />}
            <span className="hidden md:inline">{t.lowBandwidth}</span>
          </button>

          <button
            type="button"
            onClick={toggleDarkMode}
            title={t.darkMode}
            suppressHydrationWarning
            className="p-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)]"
          >
            {mounted && darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>

          <Link
            href="/search"
            className="p-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] lg:hidden"
            aria-label="Search"
          >
            <Search className="w-4 h-4" />
          </Link>

          <Link
            href="/admin"
            title="Admin & Data Governance"
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-[var(--border)] text-xs font-semibold hover:bg-[var(--surface-muted)]"
          >
            <ShieldCheck className="w-4 h-4 text-green-700 dark:text-green-400" />
            Admin
          </Link>

          <button
            type="button"
            onClick={() => setOpen(!open)}
            className="lg:hidden p-2.5 rounded-lg border border-[var(--border)]"
            aria-label="Toggle Menu"
          >
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="lg:hidden border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 grid grid-cols-2 gap-2 text-sm">
          {[
            ...links,
            { href: "/kisan-sahayak", label: "फसल रोग AI" },
            { href: "/satellite", label: "उपग्रह निगरानी" },
            { href: "/map", label: "गाँव का नक्शा" },
            { href: "/complaints", label: "शिकायत दर्ज" },
            { href: "/notices", label: "सूचना पट्ट" },
            { href: "/marketplace", label: "ग्रामीण बाजार" },
            { href: "/diary", label: "किसान डायरी" },
            { href: "/notifications", label: "अलर्ट सेवा" },
            { href: "/auth", label: "लॉगिन / खाता" },
            { href: "/admin", label: "Admin Panel" },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className="px-3 py-2.5 rounded-lg bg-[var(--surface-muted)] font-medium"
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  );
}
