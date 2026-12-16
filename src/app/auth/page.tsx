"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, UserPlus, LogOut, Trash2, MapPin, CheckCircle2, CloudSun, Wheat, Bot } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { LocationPickerFields, type SelectedLocationCodes } from "@/components/LocationPickerFields";

export default function AuthPage() {
  const router = useRouter();
  const { currentUser, preferredVillage, needsLocationSetup, refreshAuth, setPreferredVillage } = useApp();
  const [mode, setMode] = useState<"login" | "register">("login");

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(true);
  const [locCodes, setLocCodes] = useState<SelectedLocationCodes>({
    districtLgd: null,
    tehsilLgd: null,
    blockLgd: null,
    gpLgd: null,
    villageLgd: null,
  });
  const [msg, setMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [editingLocation, setEditingLocation] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setLocCodes({
        districtLgd: currentUser.preferredDistrictLgd ?? null,
        tehsilLgd: currentUser.preferredTehsilLgd ?? null,
        blockLgd: currentUser.preferredBlockLgd ?? null,
        gpLgd: currentUser.preferredGpLgd ?? null,
        villageLgd: currentUser.preferredVillageLgd ?? null,
      });
    }
  }, [currentUser]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setSuccessMsg("");
    if (mode === "login") {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const d = await res.json();
      if (!res.ok) return setMsg(d.error || "Login failed");
      await refreshAuth();
      if (d.needsLocationSetup) {
        setEditingLocation(true);
        setSuccessMsg("लॉगिन सफल! कृपया नीचे अपना जिला, ब्लॉक, ग्राम पंचायत और गाँव चुनें ताकि हम आपके हिसाब से डेटा दिखा सकें।");
      } else if (d.user?.role === "super_admin") {
        router.push("/admin");
      } else {
        setSuccessMsg("लॉगिन सफल! अब आपका व्यक्तिगत गाँव डैशबोर्ड सक्रिय है।");
      }
    } else {
      if (!locCodes.districtLgd || !locCodes.villageLgd) {
        return setMsg("कृपया अपना जिला और गाँव अवश्य चुनें ताकि हम आपके क्षेत्र की सही जानकारी दे सकें।");
      }
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          phone: phone || undefined,
          email: email || undefined,
          password,
          preferredDistrictLgd: locCodes.districtLgd,
          preferredTehsilLgd: locCodes.tehsilLgd,
          preferredBlockLgd: locCodes.blockLgd,
          preferredGpLgd: locCodes.gpLgd,
          preferredVillageLgd: locCodes.villageLgd,
          consentAccepted: consent,
        }),
      });
      const d = await res.json();
      if (!res.ok) return setMsg(d.error || "Registration failed");
      await refreshAuth();
      setSuccessMsg("खाता बन गया और आपका गाँव सहेजा गया!");
    }
  };

  const saveLocationProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setSuccessMsg("");
    if (!locCodes.districtLgd) {
      return setMsg("कृपया कम से कम अपना जिला चुनें।");
    }
    const res = await fetch("/api/auth/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        preferredDistrictLgd: locCodes.districtLgd,
        preferredTehsilLgd: locCodes.tehsilLgd,
        preferredBlockLgd: locCodes.blockLgd,
        preferredGpLgd: locCodes.gpLgd,
        preferredVillageLgd: locCodes.villageLgd,
      }),
    });
    const d = await res.json();
    if (!res.ok) return setMsg(d.error || "Save failed");
    await refreshAuth();
    setEditingLocation(false);
    setSuccessMsg("आपका गाँव, पंचायत और जिला सफलतापूर्वक सहेजा गया! अब पूरे प्लेटफॉर्म पर आपके क्षेत्र का डेटा दिखेगा।");
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setPreferredVillage(null);
    await refreshAuth();
    setSuccessMsg("लॉग आउट हो गया।");
  };

  const deleteAccount = async () => {
    if (!confirm("क्या आप अपना खाता और व्यक्तिगत पहचान डेटा स्थायी रूप से हटाना चाहते हैं?")) return;
    const res = await fetch("/api/auth/delete-account", { method: "POST" });
    if (res.ok) {
      setPreferredVillage(null);
      await refreshAuth();
      setSuccessMsg("आपका खाता और व्यक्तिगत डेटा हटा दिया गया है।");
    }
  };

  return (
    <div className="max-w-2xl mx-auto card-surface p-6 space-y-5">
      <h1 className="text-2xl font-extrabold flex items-center gap-2 text-green-900 dark:text-green-300">
        <Lock className="w-6 h-6 text-green-700" /> खाता, लॉगिन एवं आपका गाँव प्रोफ़ाइल
      </h1>
      <p className="text-xs text-[var(--text-muted)]">
        सभी सार्वजनिक गाँव, योजना, मंडी और मौसम जानकारी बिना लॉगिन के भी उपलब्ध हैं। लॉगिन/पंजीयन करने पर हम आपका जिला, ब्लॉक, ग्राम पंचायत और गाँव पूछकर पूरे ऐप का डेटा आपके क्षेत्र के अनुसार दिखाते हैं।
      </p>

      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {msg && <p className="text-xs text-red-600 font-semibold">{msg}</p>}

      {currentUser ? (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-[var(--surface-muted)] text-sm space-y-1.5">
            <div><strong>नाम:</strong> {currentUser.fullName}</div>
            <div><strong>भूमिका (Role):</strong> {currentUser.role}</div>
            {preferredVillage ? (
              <div className="pt-1 text-xs">
                <strong>सहेजा गया स्थान:</strong>{" "}
                <span className="text-green-800 dark:text-green-300 font-bold">
                  {preferredVillage.name_hi || preferredVillage.name_en}
                </span>
                {preferredVillage.gp_name_en ? ` • ग्राम पंचायत: ${preferredVillage.gp_name_en}` : ""}
                {preferredVillage.block_name_en ? ` • ब्लॉक: ${preferredVillage.block_name_en}` : ""}
                {` • जिला: ${preferredVillage.district_name_en}`}
              </div>
            ) : (
              <div className="text-xs text-amber-800 font-semibold">
                अभी आपका गाँव/जिला सहेजा नहीं गया है — कृपया नीचे चुनें।
              </div>
            )}
          </div>

          {preferredVillage && preferredVillage.lgd_code > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <Link href={`/village/${preferredVillage.lgd_code}`} className="p-3 rounded-xl bg-green-800 text-white font-bold text-center flex flex-col items-center gap-1">
                <MapPin className="w-4 h-4" /> मेरा गाँव डैशबोर्ड
              </Link>
              <Link href="/weather" className="p-3 rounded-xl border border-[var(--border)] font-semibold text-center flex flex-col items-center gap-1">
                <CloudSun className="w-4 h-4 text-sky-600" /> मेरे गाँव का मौसम
              </Link>
              <Link href="/mandi" className="p-3 rounded-xl border border-[var(--border)] font-semibold text-center flex flex-col items-center gap-1">
                <Wheat className="w-4 h-4 text-amber-700" /> मेरे जिले के मंडी भाव
              </Link>
              <Link href="/gram-mitra" className="p-3 rounded-xl border border-[var(--border)] font-semibold text-center flex flex-col items-center gap-1">
                <Bot className="w-4 h-4 text-green-700" /> Gram Mitra AI
              </Link>
            </div>
          )}

          {(needsLocationSetup || editingLocation) ? (
            <form onSubmit={saveLocationProfile} className="space-y-3">
              <LocationPickerFields value={locCodes} onChange={setLocCodes} requiredVillage />
              <div className="flex gap-2">
                <button type="submit" className="btn-primary text-xs">अपना गाँव और जिला सहेजें</button>
                {!needsLocationSetup && (
                  <button type="button" onClick={() => setEditingLocation(false)} className="px-3 py-2 rounded-xl border border-[var(--border)] text-xs">
                    रद्द करें
                  </button>
                )}
              </div>
            </form>
          ) : (
            <button type="button" onClick={() => setEditingLocation(true)} className="px-3.5 py-2 rounded-xl border border-[var(--border)] text-xs font-semibold">
              अपना गाँव / जिला बदलें
            </button>
          )}

          <div className="flex flex-wrap gap-3 pt-2 border-t border-[var(--border)]">
            <button type="button" onClick={logout} className="btn-primary text-sm">
              <LogOut className="w-4 h-4" /> लॉग आउट
            </button>
            <button type="button" onClick={deleteAccount} className="px-4 py-2.5 rounded-xl border border-red-400 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5">
              <Trash2 className="w-4 h-4" /> मेरा डेटा हटाएं (Delete Account)
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex gap-2">
            <button type="button" onClick={() => setMode("login")} className={`flex-1 py-2 rounded-xl text-sm font-bold ${mode === "login" ? "bg-green-800 text-white" : "bg-[var(--surface-muted)]"}`}>
              लॉगिन (Sign In)
            </button>
            <button type="button" onClick={() => setMode("register")} className={`flex-1 py-2 rounded-xl text-sm font-bold ${mode === "register" ? "bg-green-800 text-white" : "bg-[var(--surface-muted)]"}`}>
              नया पंजीयन (Register)
            </button>
          </div>

          <form onSubmit={submit} className="space-y-3 text-sm">
            {mode === "login" ? (
              <>
                <input autoComplete="username" suppressHydrationWarning required value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="ईमेल या मोबाइल नंबर" className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]" />
                <input autoComplete="current-password" suppressHydrationWarning required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="पासवर्ड" className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]" />
              </>
            ) : (
              <>
                <input autoComplete="name" suppressHydrationWarning required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="पूरा नाम *" className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input autoComplete="tel" suppressHydrationWarning value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10 अंकों का मोबाइल नंबर" className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]" />
                  <input autoComplete="email" suppressHydrationWarning type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ईमेल (वैकल्पिक)" className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]" />
                </div>
                <input autoComplete="new-password" suppressHydrationWarning required type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="पासवर्ड (कम से कम 8 अक्षर) *" className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]" />

                <LocationPickerFields value={locCodes} onChange={setLocCodes} requiredVillage />

                <label className="flex items-start gap-2 text-xs text-[var(--text-muted)] cursor-pointer">
                  <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                  <span>मैं न्यूनतम डेटा संग्रह एवं गोपनीयता नीति से सहमत हूँ। (हम आधार नंबर या बैंक पासवर्ड नहीं मांगते।)</span>
                </label>
              </>
            )}
            <button type="submit" className="btn-primary w-full">
              <UserPlus className="w-4 h-4" /> {mode === "login" ? "लॉगिन करें" : "गाँव के साथ खाता बनाएं"}
            </button>
          </form>
        </>
      )}
    </div>
  );
}
