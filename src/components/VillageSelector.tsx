"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MapPin, Search, Navigation, BookmarkCheck, ArrowRight } from "lucide-react";
import { useApp, type PreferredVillage } from "./AppProvider";
import { UI_TEXT } from "@/lib/i18n";

interface OptionItem {
  lgd_code: number;
  name_en: string;
  name_hi?: string | null;
  slug?: string;
}

export function VillageSelector({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const { mounted, lang, preferredVillage, setPreferredVillage, currentUser, refreshAuth } = useApp();
  const t = UI_TEXT[lang];

  const [districts, setDistricts] = useState<OptionItem[]>([]);
  const [tehsils, setTehsils] = useState<OptionItem[]>([]);
  const [blocks, setBlocks] = useState<OptionItem[]>([]);
  const [gpsList, setGpsList] = useState<OptionItem[]>([]);
  const [villages, setVillages] = useState<Array<Record<string, unknown>>>([]);

  const [selectedDistrict, setSelectedDistrict] = useState<string>("");
  const [selectedTehsil, setSelectedTehsil] = useState<string>("");
  const [selectedBlock, setSelectedBlock] = useState<string>("");
  const [selectedGp, setSelectedGp] = useState<string>("");
  const [selectedVillage, setSelectedVillage] = useState<string>("");

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Array<Record<string, unknown>>>([]);
  const [gpsStatus, setGpsStatus] = useState<string>("");
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    fetch("/api/locations?type=districts")
      .then((r) => r.json())
      .then((d) => setDistricts(d.items || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedDistrict) {
      setTehsils([]);
      setBlocks([]);
      setGpsList([]);
      setVillages([]);
      return;
    }
    fetch(`/api/locations?type=tehsils&districtLgd=${selectedDistrict}`)
      .then((r) => r.json())
      .then((d) => setTehsils(d.items || []));
    fetch(`/api/locations?type=blocks&districtLgd=${selectedDistrict}`)
      .then((r) => r.json())
      .then((d) => setBlocks(d.items || []));
    fetch(`/api/locations?type=gram_panchayats&districtLgd=${selectedDistrict}`)
      .then((r) => r.json())
      .then((d) => setGpsList(d.items || []));
  }, [selectedDistrict]);

  useEffect(() => {
    if (!selectedBlock) return;
    fetch(`/api/locations?type=gram_panchayats&blockLgd=${selectedBlock}`)
      .then((r) => r.json())
      .then((d) => setGpsList(d.items || []));
    fetch(`/api/locations?type=villages&blockLgd=${selectedBlock}`)
      .then((r) => r.json())
      .then((d) => setVillages(d.items || []));
  }, [selectedBlock]);

  useEffect(() => {
    if (!selectedGp) return;
    fetch(`/api/locations?type=villages&gpLgd=${selectedGp}`)
      .then((r) => r.json())
      .then((d) => setVillages(d.items || []));
  }, [selectedGp]);

  useEffect(() => {
    if (!selectedTehsil || selectedBlock || selectedGp) return;
    fetch(`/api/locations?type=villages&tehsilLgd=${selectedTehsil}`)
      .then((r) => r.json())
      .then((d) => setVillages(d.items || []));
  }, [selectedTehsil, selectedBlock, selectedGp]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(() => {
      fetch(`/api/locations?type=search&q=${encodeURIComponent(q)}`)
        .then((r) => r.json())
        .then((d) => setSearchResults(d.items || []))
        .catch(() => {});
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleGpsDetect = () => {
    if (!navigator.geolocation) {
      setGpsStatus("आपका ब्राउज़र GPS लोकेशन सपोर्ट नहीं करता।");
      return;
    }
    setGpsStatus("सहमति से लोकेशन प्राप्त की जा रही है...");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const res = await fetch(
          `/api/locations?type=gps&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`
        );
        const data = await res.json();
        setSearchResults(data.items || []);
        setGpsStatus(
          data.items?.length
            ? "नजदीकी संभावित गाँव नीचे दिखाए गए हैं (कृपया पुष्टि करें):"
            : "नजदीकी गाँव नहीं मिला; नाम से खोजें।"
        );
      },
      () => {
        setGpsStatus("GPS अनुमति अस्वीकृत या अनुपलब्ध। कृपया जिला/गाँव चुनें।");
      },
      { timeout: 8000 }
    );
  };

  const openVillage = (v: Record<string, unknown>, savePref = false) => {
    const pref: PreferredVillage = {
      lgd_code: Number(v.lgd_code),
      name_en: String(v.name_en),
      name_hi: (v.name_hi as string | null) ?? null,
      slug: String(v.slug || "village"),
      district_lgd_code: Number(v.district_lgd_code),
      district_name_en: String(v.district_name_en || ""),
      district_slug: String(v.district_slug || "mp"),
      block_name_en: (v.block_name_en as string | null) ?? null,
      block_slug: (v.block_slug as string | null) ?? null,
      gp_name_en: (v.gp_name_en as string | null) ?? null,
      gp_slug: (v.gp_slug as string | null) ?? null,
    };
    if (savePref) {
      setPreferredVillage(pref);
      if (currentUser) {
        fetch("/api/auth/profile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            preferredDistrictLgd: pref.district_lgd_code,
            preferredVillageLgd: pref.lgd_code,
          }),
        })
          .then(() => refreshAuth())
          .catch(() => {});
      }
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2500);
    }
    if (pref.district_slug && pref.block_slug && pref.gp_slug && pref.slug) {
      router.push(`/mp/${pref.district_slug}/${pref.block_slug}/${pref.gp_slug}/${pref.slug}?lgd=${pref.lgd_code}`);
    } else {
      router.push(`/village/${pref.lgd_code}`);
    }
  };

  const chosenVillageObj = villages.find((v) => String(v.lgd_code) === selectedVillage);

  return (
    <section className={`card-surface p-4 sm:p-6 ${compact ? "" : "shadow-md"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold flex items-center gap-2 text-green-900 dark:text-green-300">
            <MapPin className="w-5 h-5 text-green-700 dark:text-green-400" />
            {t.selectVillageTitle}
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            LGD सत्यापित पदानुक्रम: मध्य प्रदेश → जिला → तहसील → जनपद / ब्लॉक → ग्राम पंचायत → राजस्व ग्राम
          </p>
        </div>

        <button
          type="button"
          onClick={handleGpsDetect}
          className="px-3 py-2 rounded-xl border border-green-700 text-green-800 dark:text-green-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--surface-muted)]"
        >
          <Navigation className="w-4 h-4" />
          {t.gpsDetect}
        </button>
      </div>

      {/* Hindi/English Instant Village Search */}
      <div className="relative mb-4">
        <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-[var(--text-muted)]" />
        <input
          type="text"
          autoComplete="off"
          suppressHydrationWarning
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t.searchPlaceholder}
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm focus:ring-2 focus:ring-green-600 outline-none"
        />
      </div>

      {gpsStatus && <p className="text-xs text-amber-800 dark:text-amber-300 mb-2">{gpsStatus}</p>}

      {searchResults.length > 0 && (
        <div className="mb-4 max-h-60 overflow-y-auto rounded-xl border border-[var(--border)] divide-y divide-[var(--border)] bg-[var(--bg)]">
          {searchResults.map((v) => (
            <div
              key={String(v.lgd_code)}
              className="p-3 flex flex-wrap items-center justify-between gap-2 hover:bg-[var(--surface-muted)]"
            >
              <div>
                <div className="font-semibold text-sm">
                  {String(v.name_hi || v.name_en)}{" "}
                  <span className="text-xs font-normal text-[var(--text-muted)]">
                    ({String(v.name_en)} • LGD {String(v.lgd_code)})
                  </span>
                </div>
                <div className="text-xs text-[var(--text-muted)]">
                  ग्राम पंचायत: {String(v.gp_name_en || "उपलब्ध नहीं")} | ब्लॉक: {String(v.block_name_en || "-")} | जिला:{" "}
                  <strong>{String(v.district_name_en)}</strong>
                  {v.pincode ? ` • PIN ${String(v.pincode)}` : ""}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openVillage(v, true)}
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] text-xs font-semibold hover:bg-[var(--surface)]"
                >
                  सहेजें व खोलें
                </button>
                <button
                  type="button"
                  onClick={() => openVillage(v, false)}
                  className="px-3 py-1.5 rounded-lg bg-green-700 text-white text-xs font-semibold"
                >
                  डैशबोर्ड देखें
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Hierarchical Cascading Dropdowns */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div>
          <label className="block text-xs font-semibold mb-1">1. जिला (District)</label>
          <select
            autoComplete="off"
            suppressHydrationWarning
            value={selectedDistrict}
            onChange={(e) => {
              setSelectedDistrict(e.target.value);
              setSelectedTehsil("");
              setSelectedBlock("");
              setSelectedGp("");
              setSelectedVillage("");
            }}
            className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm"
          >
            <option value="">-- जिला चुनें --</option>
            {districts.map((d) => (
              <option key={d.lgd_code} value={d.lgd_code}>
                {d.name_hi ? `${d.name_hi} (${d.name_en})` : d.name_en}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">2. तहसील (Tehsil)</label>
          <select
            autoComplete="off"
            suppressHydrationWarning
            value={selectedTehsil}
            onChange={(e) => setSelectedTehsil(e.target.value)}
            disabled={!selectedDistrict}
            className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm disabled:opacity-50"
          >
            <option value="">-- तहसील (वैकल्पिक) --</option>
            {tehsils.map((item) => (
              <option key={item.lgd_code} value={item.lgd_code}>
                {item.name_en}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">3. जनपद / ब्लॉक (Block)</label>
          <select
            autoComplete="off"
            suppressHydrationWarning
            value={selectedBlock}
            onChange={(e) => {
              setSelectedBlock(e.target.value);
              setSelectedGp("");
              setSelectedVillage("");
            }}
            disabled={!selectedDistrict}
            className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm disabled:opacity-50"
          >
            <option value="">-- ब्लॉक चुनें --</option>
            {blocks.map((b) => (
              <option key={b.lgd_code} value={b.lgd_code}>
                {b.name_hi ? `${b.name_hi} (${b.name_en})` : b.name_en}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">4. ग्राम पंचायत (GP)</label>
          <select
            autoComplete="off"
            suppressHydrationWarning
            value={selectedGp}
            onChange={(e) => {
              setSelectedGp(e.target.value);
              setSelectedVillage("");
            }}
            disabled={!selectedDistrict}
            className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm disabled:opacity-50"
          >
            <option value="">-- ग्राम पंचायत चुनें --</option>
            {gpsList.map((gp) => (
              <option key={gp.lgd_code} value={gp.lgd_code}>
                {gp.name_hi ? `${gp.name_hi} (${gp.name_en})` : gp.name_en}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">5. राजस्व ग्राम (Village)</label>
          <select
            autoComplete="off"
            suppressHydrationWarning
            value={selectedVillage}
            onChange={(e) => setSelectedVillage(e.target.value)}
            disabled={villages.length === 0}
            className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm disabled:opacity-50"
          >
            <option value="">-- गाँव चुनें ({villages.length}) --</option>
            {villages.map((v) => (
              <option key={String(v.lgd_code)} value={String(v.lgd_code)}>
                {v.name_hi ? `${String(v.name_hi)} (${String(v.name_en)})` : String(v.name_en)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-[var(--text-muted)]">
          {mounted && preferredVillage ? (
            <span className="inline-flex items-center gap-1.5 text-green-800 dark:text-green-300 font-semibold">
              <BookmarkCheck className="w-4 h-4" />
              सहेजा गया गाँव: {preferredVillage.name_hi || preferredVillage.name_en}, {preferredVillage.district_name_en}
            </span>
          ) : (
            <span>राजस्व ग्राम और उससे संबद्ध ग्राम पंचायत को अलग-अलग प्रदर्शित किया जाता है।</span>
          )}
          {savedToast && <span className="ml-2 text-emerald-700 font-bold">✓ सहेजा गया!</span>}
        </div>

        {chosenVillageObj && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => openVillage(chosenVillageObj, true)}
              className="px-3.5 py-2.5 rounded-xl border border-green-700 text-green-800 dark:text-green-300 text-xs font-semibold"
            >
              {t.savePreferred}
            </button>
            <button
              type="button"
              onClick={() => openVillage(chosenVillageObj, false)}
              className="btn-primary text-sm"
            >
              गाँव डैशबोर्ड खोलें <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
