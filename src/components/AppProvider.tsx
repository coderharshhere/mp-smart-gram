"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { HelperConfig, LanguageCode } from "@/lib/types";

export interface PreferredVillage {
  lgd_code: number;
  name_en: string;
  name_hi?: string | null;
  slug: string;
  district_lgd_code: number;
  district_name_en: string;
  district_name_hi?: string | null;
  district_slug: string;
  tehsil_lgd_code?: number | null;
  tehsil_name_en?: string | null;
  block_lgd_code?: number | null;
  block_name_en?: string | null;
  block_slug?: string | null;
  gp_lgd_code?: number | null;
  gp_name_en?: string | null;
  gp_slug?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export interface AuthUserSummary {
  id: number;
  fullName: string;
  phone?: string | null;
  email?: string | null;
  role: string;
  preferredDistrictLgd?: number | null;
  preferredTehsilLgd?: number | null;
  preferredBlockLgd?: number | null;
  preferredGpLgd?: number | null;
  preferredVillageLgd?: number | null;
}

interface AppContextValue {
  mounted: boolean;
  lang: LanguageCode;
  setLang: (l: LanguageCode) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  lowBandwidth: boolean;
  toggleLowBandwidth: () => void;
  preferredVillage: PreferredVillage | null;
  setPreferredVillage: (v: PreferredVillage | null) => void;
  currentUser: AuthUserSummary | null;
  needsLocationSetup: boolean;
  refreshAuth: () => Promise<void>;
  sessionToken: string;
  helperConfig: HelperConfig | null;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const [lang, setLangState] = useState<LanguageCode>("hi");
  const [darkMode, setDarkMode] = useState(false);
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [preferredVillage, setPreferredVillageState] = useState<PreferredVillage | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUserSummary | null>(null);
  const [needsLocationSetup, setNeedsLocationSetup] = useState(false);
  const [sessionToken, setSessionToken] = useState("anon-session");
  const [helperConfig, setHelperConfig] = useState<HelperConfig | null>(null);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setCurrentUser(data.user || null);
      setNeedsLocationSetup(Boolean(data.needsLocationSetup));
      if (data.preferredVillage) {
        setPreferredVillageState(data.preferredVillage);
        localStorage.setItem("mp_sg_village", JSON.stringify(data.preferredVillage));
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    setMounted(true);

    const savedLang = localStorage.getItem("mp_sg_lang") as LanguageCode | null;
    if (savedLang && ["hi", "en", "hinglish"].includes(savedLang)) setLangState(savedLang);

    const savedDark = localStorage.getItem("mp_sg_dark") === "1";
    setDarkMode(savedDark);
    document.documentElement.classList.toggle("dark", savedDark);

    const savedLow = localStorage.getItem("mp_sg_low_bw") === "1";
    setLowBandwidth(savedLow);
    document.documentElement.classList.toggle("low-bandwidth", savedLow);

    try {
      const savedV = localStorage.getItem("mp_sg_village");
      if (savedV) setPreferredVillageState(JSON.parse(savedV));
    } catch {
      // ignore
    }

    let tok = localStorage.getItem("mp_sg_session_token");
    if (!tok) {
      tok = `sg_${Math.random().toString(36).slice(2)}_${Date.now().toString(36)}`;
      localStorage.setItem("mp_sg_session_token", tok);
    }
    setSessionToken(tok);

    fetch("/api/helper/config")
      .then((r) => r.json())
      .then((d) => setHelperConfig(d))
      .catch(() => {});

    refreshAuth();

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, [refreshAuth]);

  const setLang = (l: LanguageCode) => {
    setLangState(l);
    localStorage.setItem("mp_sg_lang", l);
  };

  const toggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    localStorage.setItem("mp_sg_dark", next ? "1" : "0");
    document.documentElement.classList.toggle("dark", next);
  };

  const toggleLowBandwidth = () => {
    const next = !lowBandwidth;
    setLowBandwidth(next);
    localStorage.setItem("mp_sg_low_bw", next ? "1" : "0");
    document.documentElement.classList.toggle("low-bandwidth", next);
  };

  const setPreferredVillage = (v: PreferredVillage | null) => {
    setPreferredVillageState(v);
    if (v) localStorage.setItem("mp_sg_village", JSON.stringify(v));
    else localStorage.removeItem("mp_sg_village");
  };

  return (
    <AppContext.Provider
      value={{
        mounted,
        lang,
        setLang,
        darkMode,
        toggleDarkMode,
        lowBandwidth,
        toggleLowBandwidth,
        preferredVillage,
        setPreferredVillage,
        currentUser,
        needsLocationSetup,
        refreshAuth,
        sessionToken,
        helperConfig,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
