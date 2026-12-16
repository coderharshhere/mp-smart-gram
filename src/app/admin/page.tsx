"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck, RefreshCw, Upload, Settings, Brain, Check, X, Mail, DatabaseZap } from "lucide-react";

export default function AdminPage() {
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [pipelineStatus, setPipelineStatus] = useState<Record<string, unknown> | null>(null);
  const [authError, setAuthError] = useState("");
  const [syncMsg, setSyncMsg] = useState("");
  const [syncingAll, setSyncingAll] = useState(false);
  const [dataGovKeyInput, setDataGovKeyInput] = useState("");
  const [bulkFile, setBulkFile] = useState<File | null>(null);
  const [bulkRes, setBulkRes] = useState("");

  // Harsh Helper config state
  const [hBrand, setHBrand] = useState("Harsh Computer");
  const [hPerson, setHPerson] = useState("Harsh Tiwari");
  const [hPhone, setHPhone] = useState("8435273042");
  const [hWa, setHWa] = useState("918435273042");
  const [hHours, setHHours] = useState("सोमवार - शनिवार: सुबह 9:00 से शाम 7:00 बजे तक");
  const [hAvail, setHAvail] = useState(true);
  const [cfgSaved, setCfgSaved] = useState("");

  const loadAll = async () => {
    const meRes = await fetch("/api/auth/me", { cache: "no-store" });
    const meData = await meRes.json().catch(() => ({ user: null }));
    const role = meData?.user?.role;
    if (!role || !["super_admin", "district_moderator", "village_moderator", "support_agent"].includes(role)) {
      setAuthError("प्रशासन डैशबोर्ड देखने के लिए Super Admin / Moderator के रूप में लॉगिन करें।");
      return;
    }

    const res = await fetch("/api/admin/overview");
    if (res.status === 401 || res.status === 403) {
      setAuthError("प्रशासन डैशबोर्ड देखने के लिए Super Admin / Moderator के रूप में लॉगिन करें।");
      return;
    }
    const d = await res.json();
    setData(d);

    const pRes = await fetch("/api/admin/sync-all");
    if (pRes.ok) {
      setPipelineStatus(await pRes.json());
    }

    const cfgRes = await fetch("/api/helper/config");
    const cfg = await cfgRes.json();
    setHBrand(cfg.service_name || "Harsh Computer");
    setHPerson(cfg.contact_person || "Harsh Tiwari");
    setHPhone(cfg.contact_phone || "8435273042");
    setHWa(cfg.whatsapp_phone || "918435273042");
    setHHours(cfg.working_hours || "");
    setHAvail(Boolean(cfg.is_available));
  };

  useEffect(() => {
    loadAll();
  }, []);

  if (authError) {
    return (
      <div className="max-w-lg mx-auto card-surface p-8 text-center space-y-4">
        <ShieldCheck className="w-10 h-10 text-green-700 mx-auto" />
        <h1 className="text-xl font-bold">Harsh Computer – Super Admin Panel</h1>
        <p className="text-sm text-[var(--text-muted)]">{authError}</p>
        <Link href="/auth" className="btn-primary">एडमिन लॉगिन करें →</Link>
      </div>
    );
  }

  if (!data) return <div className="p-8 text-sm">प्रशासन डेटा लोड हो रहा है...</div>;

  const counts = (data.counts || {}) as Record<string, number>;
  const dataSources = (data.dataSources || []) as Array<Record<string, unknown>>;
  const syncLogs = (data.syncLogs || []) as Array<Record<string, unknown>>;
  const helperRequests = (data.helperRequests || []) as Array<Record<string, unknown>>;
  const pendingComplaints = (data.pendingComplaints || []) as Array<Record<string, unknown>>;
  const pendingPois = (data.pendingPois || []) as Array<Record<string, unknown>>;
  const topAiGaps = (data.topAiGaps || []) as Array<Record<string, unknown>>;
  const usersList = (data.users || []) as Array<Record<string, unknown>>;
  const auditLogs = (data.auditLogs || []) as Array<Record<string, unknown>>;

  const coverage = (pipelineStatus?.coverage || {}) as Record<string, number>;
  const syncJobs = (pipelineStatus?.jobs || []) as Array<Record<string, unknown>>;
  const apiAccessContacts = (pipelineStatus?.api_access_contacts || {}) as Record<string, Record<string, string>>;

  const moderate = async (entity: string, id: number, status: string) => {
    await fetch("/api/admin/moderate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity, id, status }),
    });
    loadAll();
  };

  const runSyncAllMp = async () => {
    setSyncingAll(true);
    setSyncMsg("सम्पूर्ण मध्य प्रदेश (LGD, NeGD ISL 337, Data.gov.in व विभागीय API जांच) सिंक हो रहा है...");
    try {
      const r = await fetch("/api/admin/sync-all", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dataGovApiKey: dataGovKeyInput || undefined }),
      });
      const d = await r.json();
      setSyncMsg(
        `Sync All MP पूर्ण (${d.status}): Fetched ${d.records_fetched}, Upserted ${d.records_upserted}, Duplicates Skipped ${d.records_skipped_dup}, Failed ${d.failed_requests}`
      );
      await loadAll();
    } finally {
      setSyncingAll(false);
    }
  };

  const submitBulkZipOrCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkFile) return;
    const fd = new FormData();
    fd.append("file", bulkFile);
    fd.append("sourceOrg", "Statewide Bulk Import (Admin)");
    fd.append("sourceUrl", "https://egramswaraj.gov.in/");
    const r = await fetch("/api/admin/bulk-import", { method: "POST", body: fd });
    const d = await r.json();
    setBulkRes(
      r.ok
        ? `Files: ${(d.files_processed || []).join(", ")} | Inserted: ${d.inserted}, Skipped Duplicates: ${d.skipped_duplicates}, Errors: ${(d.errors || []).length}`
        : `Error: ${d.error}`
    );
    loadAll();
  };

  return (
    <div className="space-y-6">
      <div className="card-surface p-6">
        <div className="flex flex-wrap justify-between items-start gap-3">
          <div>
            <h1 className="text-2xl font-extrabold flex items-center gap-2 text-green-900 dark:text-green-300">
              <ShieldCheck className="w-6 h-6 text-green-700" /> Super-Admin & Statewide Govt Ingestion Dashboard
            </h1>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Harsh Computer • स्वचालित मध्य प्रदेश सरकारी डेटा सिंक, उपग्रह कैश कवरेज, मॉडरेशन व ऑडिट।
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="password"
              autoComplete="off"
              suppressHydrationWarning
              value={dataGovKeyInput}
              onChange={(e) => setDataGovKeyInput(e.target.value)}
              placeholder="DATA_GOV_API_KEY (वैकल्पिक)"
              className="p-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-xs w-52"
            />
            <button
              type="button"
              disabled={syncingAll}
              onClick={runSyncAllMp}
              className="btn-primary text-xs disabled:opacity-60"
            >
              <DatabaseZap className="w-4 h-4" />
              {syncingAll ? "Sync All MP चल रहा है..." : "Sync All Madhya Pradesh"}
            </button>
          </div>
        </div>
        {syncMsg && <p className="mt-3 text-xs font-bold text-amber-800 dark:text-amber-300">{syncMsg}</p>}

        {/* Statewide Coverage Metrics */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-[var(--surface-muted)]">जिले: <strong className="text-base block">{counts.districts}</strong></div>
          <div className="p-3 rounded-xl bg-[var(--surface-muted)]">ग्राम पंचायत: <strong className="text-base block">{counts.gram_panchayats?.toLocaleString("en-IN")}</strong></div>
          <div className="p-3 rounded-xl bg-[var(--surface-muted)]">गाँव: <strong className="text-base block">{counts.villages?.toLocaleString("en-IN")}</strong></div>
          <div className="p-3 rounded-xl bg-[var(--surface-muted)]">फाइनेंस कवरेज GP: <strong className="text-base block">{coverage.gps_with_finance ?? 0} ({coverage.gp_finance_coverage_pct ?? 0}%)</strong></div>
          <div className="p-3 rounded-xl bg-[var(--surface-muted)]">उपग्रह कैश दृश्य: <strong className="text-base block">{coverage.cached_satellite_scenes ?? 0}</strong></div>
          <div className="p-3 rounded-xl bg-[var(--surface-muted)]">लंबित सहायता / मॉडरेशन: <strong className="text-base block">{(counts.pending_helper_requests || 0) + (counts.pending_complaints || 0) + (counts.pending_pois || 0)}</strong></div>
        </div>
      </div>

      {/* Sync Jobs Progress & Failed Requests */}
      <div className="card-surface p-5 space-y-3">
        <h2 className="font-bold text-lg flex items-center gap-2">
          <RefreshCw className="w-5 h-5 text-green-700" /> स्वचालित सिंक जॉब इतिहास एवं कवरेज (Sync Jobs & Failures)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-left">
                <th className="p-2">Job #</th>
                <th className="p-2">प्रकार</th>
                <th className="p-2">स्थिति</th>
                <th className="p-2">Fetched / Upserted / Dup Skipped</th>
                <th className="p-2">Failed</th>
                <th className="p-2">समय (Finished)</th>
              </tr>
            </thead>
            <tbody>
              {syncJobs.length === 0 && (
                <tr><td colSpan={6} className="p-3 text-[var(--text-muted)]">अभी कोई Sync All MP जॉब नहीं चलाया गया है। ऊपर &quot;Sync All Madhya Pradesh&quot; बटन दबाएं।</td></tr>
              )}
              {syncJobs.map((j) => (
                <tr key={String(j.id)} className="border-b border-[var(--border)]">
                  <td className="p-2 font-bold">#{String(j.id)}</td>
                  <td className="p-2">{String(j.job_type)}</td>
                  <td className="p-2">
                    <span className={`px-2 py-0.5 rounded font-bold ${j.status === "success" ? "bg-green-100 text-green-900" : "bg-amber-100 text-amber-900"}`}>
                      {String(j.status)}
                    </span>
                  </td>
                  <td className="p-2">{String(j.records_fetched)} / {String(j.records_upserted)} / {String(j.records_skipped_dup)}</td>
                  <td className="p-2 text-red-600 font-semibold">{String(j.failed_requests)}</td>
                  <td className="p-2">{String(j.finished_at || j.started_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* API Access Request Workflow + Data Sources Registry */}
      <div className="card-surface p-5 space-y-4">
        <h2 className="font-bold text-lg">आधिकारिक सरकारी डेटा स्रोत व API प्राधिकरण कार्यप्रवाह (API Access Request Workflow)</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {Object.entries(apiAccessContacts).map(([k, info]) => (
            <div key={k} className="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-300 space-y-1.5">
              <div className="font-bold text-sm">{info.agency}</div>
              <div><strong>संपर्क अधिकारी:</strong> {info.contact_person}</div>
              <div><strong>ईमेल:</strong> {info.email} • <strong>फ़ोन:</strong> {info.phone}</div>
              <div className="text-[var(--text-muted)]">{info.reason}</div>
              <div className="flex flex-wrap gap-2 pt-1">
                {info.email && info.email.includes("@") && (
                  <a
                    href={`mailto:${info.email}?subject=${encodeURIComponent(`API Integration Request for MP Smart Gram (${k})`)}&body=${encodeURIComponent(`Respected Sir/Madam,\n\nWe are developing MP Smart Gram, a public transparency and farmer assistance platform for Madhya Pradesh villages (Harsh Computer).\nWe respectfully request authorized read-only API / bulk dataset access for ${k}.\n\nReference: ${info.reference_url}\nContact: Harsh Tiwari (8435273042)`)}`}
                    className="px-2.5 py-1.5 rounded-lg bg-green-800 text-white font-semibold inline-flex items-center gap-1"
                  >
                    <Mail className="w-3.5 h-3.5" /> API एक्सेस अनुरोध ईमेल भेजें
                  </a>
                )}
                <a href={info.reference_url} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] font-semibold">
                  आधिकारिक संदर्भ ↗
                </a>
              </div>
            </div>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-left">
                <th className="p-2">स्रोत (Source)</th>
                <th className="p-2">मोड</th>
                <th className="p-2">स्थिति</th>
                <th className="p-2">सीमा / नोट</th>
              </tr>
            </thead>
            <tbody>
              {dataSources.map((s) => (
                <tr key={String(s.id)} className="border-b border-[var(--border)]">
                  <td className="p-2 font-semibold">
                    <a href={String(s.official_url)} target="_blank" rel="noopener noreferrer" className="underline">{String(s.name)}</a>
                  </td>
                  <td className="p-2">{String(s.integration_mode)}</td>
                  <td className="p-2">
                    <span className={`px-2 py-0.5 rounded font-bold ${s.status === "connected" ? "bg-green-100 text-green-900" : "bg-amber-100 text-amber-900"}`}>
                      {String(s.status)}
                    </span>
                  </td>
                  <td className="p-2 text-[var(--text-muted)]">{String(s.limitation_note || "")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Harsh Helper Config + Statewide Bulk ZIP/CSV Fallback */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-surface p-5 space-y-3 text-sm">
          <h2 className="font-bold text-base flex items-center gap-2"><Settings className="w-4 h-4 text-green-700" /> Harsh Helper संपर्क एवं सेवा सेटिंग्स</h2>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div><label className="font-semibold">सेवा नाम</label><input value={hBrand} onChange={(e) => setHBrand(e.target.value)} className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]" /></div>
            <div><label className="font-semibold">संपर्क व्यक्ति</label><input value={hPerson} onChange={(e) => setHPerson(e.target.value)} className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]" /></div>
            <div><label className="font-semibold">मोबाइल (Call)</label><input value={hPhone} onChange={(e) => setHPhone(e.target.value)} className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]" /></div>
            <div><label className="font-semibold">WhatsApp (91...)</label><input value={hWa} onChange={(e) => setHWa(e.target.value)} className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]" /></div>
          </div>
          <input value={hHours} onChange={(e) => setHHours(e.target.value)} className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] text-xs" />
          <label className="flex items-center gap-2 text-xs font-semibold">
            <input type="checkbox" checked={hAvail} onChange={(e) => setHAvail(e.target.checked)} /> सेवा अभी उपलब्ध है
          </label>
          <button
            type="button"
            onClick={async () => {
              const r = await fetch("/api/admin/config", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  serviceName: hBrand,
                  contactPerson: hPerson,
                  contactPhone: hPhone,
                  whatsappPhone: hWa,
                  workingHours: hHours,
                  isAvailable: hAvail,
                }),
              });
              setCfgSaved(r.ok ? "सेटिंग्स अपडेट हो गईं!" : "त्रुटि");
            }}
            className="btn-primary text-xs"
          >
            कॉन्फ़िगरेशन सहेजें
          </button>
          {cfgSaved && <span className="ml-2 text-xs text-green-700 font-bold">{cfgSaved}</span>}
        </div>

        <form onSubmit={submitBulkZipOrCsv} className="card-surface p-5 space-y-3 text-sm">
          <h2 className="font-bold text-base flex items-center gap-2"><Upload className="w-4 h-4 text-green-700" /> Statewide Bulk ZIP / CSV Fallback Importer</h2>
          <p className="text-xs text-[var(--text-muted)]">
            एक-एक पंचायत CSV के बजाय पूरे राज्य या जिले का एक साथ <code>.zip</code> या <code>.csv</code> डेटासेट (फंड, प्रोजेक्ट, सार्वजनिक संपत्तियां) अपलोड करें; डुप्लिकेट स्वतः छोड़े जाते हैं।
          </p>
          <input
            type="file"
            accept=".csv,.zip"
            onChange={(e) => setBulkFile(e.target.files?.[0] || null)}
            className="w-full p-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-xs"
          />
          <button type="submit" disabled={!bulkFile} className="btn-primary text-xs disabled:opacity-50">
            Statewide Bulk ZIP/CSV अपलोड व सिंक करें
          </button>
          {bulkRes && <p className="text-xs font-bold text-green-800 dark:text-green-300">{bulkRes}</p>}
        </form>
      </div>

      {/* Helper Requests + Moderation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-surface p-5 space-y-2.5">
          <h2 className="font-bold text-base">Harsh Helper सहायता / कॉलबैक अनुरोध ({helperRequests.length})</h2>
          <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
            {helperRequests.map((r) => (
              <div key={String(r.id)} className="p-3 rounded-xl bg-[var(--surface-muted)] flex justify-between items-start gap-2">
                <div>
                  <div className="font-bold">{String(r.tracking_code)} — {String(r.requester_name)} ({String(r.requester_phone)})</div>
                  <div>{String(r.service_type)} • {String(r.village_name || "")}, {String(r.district_name || "")}</div>
                  <div className="text-[var(--text-muted)]">{String(r.description)}</div>
                </div>
                <select
                  value={String(r.status)}
                  onChange={(e) => moderate("helper_request", Number(r.id), e.target.value)}
                  className="p-1.5 rounded border border-[var(--border)] bg-[var(--surface)]"
                >
                  <option value="pending">pending</option>
                  <option value="contacted">contacted</option>
                  <option value="in_progress">in_progress</option>
                  <option value="completed">completed</option>
                </select>
              </div>
            ))}
          </div>
        </div>

        <div className="card-surface p-5 space-y-2.5">
          <h2 className="font-bold text-base">मॉडरेशन कतार (शिकायतें व मैप स्थान)</h2>
          <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
            {pendingComplaints.map((c) => (
              <div key={`c-${c.id}`} className="p-3 rounded-xl bg-[var(--surface-muted)] flex justify-between items-center gap-2">
                <div>
                  <div className="font-bold">[शिकायत] {String(c.title)} ({String(c.moderation_status)})</div>
                  <div className="text-[var(--text-muted)]">{String(c.village_name)}, {String(c.district_name)}</div>
                </div>
                <div className="flex gap-1">
                  <button type="button" onClick={() => moderate("complaint", Number(c.id), "published")} className="p-1.5 rounded bg-green-700 text-white"><Check className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => moderate("complaint", Number(c.id), "rejected")} className="p-1.5 rounded bg-red-600 text-white"><X className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            ))}
            {pendingPois.map((p) => (
              <div key={`p-${p.id}`} className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)] flex justify-between items-center gap-2">
                <div>
                  <div className="font-bold">[नक्शा स्थान] {String(p.name_hi)} ({String(p.category)})</div>
                </div>
                <div className="flex gap-1">
                  <button type="button" onClick={() => moderate("map_poi", Number(p.id), "approved")} className="p-1.5 rounded bg-green-700 text-white"><Check className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => moderate("map_poi", Number(p.id), "rejected")} className="p-1.5 rounded bg-red-600 text-white"><X className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* AI Self-Learning & Audit Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-surface p-5 space-y-3">
          <h2 className="font-bold text-base flex items-center gap-2"><Brain className="w-4 h-4 text-green-700" /> AI सुधार रिपोर्ट एवं सिंक लॉग</h2>
          <div className="space-y-1.5 text-xs max-h-40 overflow-y-auto">
            {topAiGaps.length === 0 && <p className="text-[var(--text-muted)]">अभी कोई नकारात्मक AI फीडबैक नहीं है।</p>}
            {topAiGaps.map((g, i) => (
              <div key={i} className="p-2 rounded bg-[var(--surface-muted)]">
                &quot;{String(g.query_text)}&quot; — {String(g.confidence)} (rating: {String(g.rating ?? "none")})
              </div>
            ))}
          </div>
        </div>

        <div className="card-surface p-5 space-y-2">
          <h2 className="font-bold text-base">ऑडिट लॉग एवं सिंक इतिहास</h2>
          <div className="space-y-1.5 text-xs max-h-56 overflow-y-auto">
            {syncLogs.slice(0, 8).map((sl) => (
              <div key={`sl-${sl.id}`} className="p-2 rounded bg-[var(--surface-muted)]">
                [Sync: {String(sl.source_id)}] {String(sl.status)} — {String(sl.message)}
              </div>
            ))}
            {auditLogs.slice(0, 8).map((al) => (
              <div key={`al-${al.id}`} className="p-2 rounded bg-[var(--bg)] border border-[var(--border)]">
                [{String(al.action)}] {String(al.target_type)}:{String(al.target_id)} — {String(al.details || "")}
              </div>
            ))}
          </div>
        </div>
      </div>

      {usersList.length > 0 && (
        <div className="card-surface p-5 space-y-3">
          <h2 className="font-bold text-base">उपयोगकर्ता एवं भूमिका प्रबंधन (RBAC Users)</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-left">
                  <th className="p-2">नाम</th>
                  <th className="p-2">ईमेल / मोबाइल</th>
                  <th className="p-2">भूमिका (Role)</th>
                  <th className="p-2">बदलें</th>
                </tr>
              </thead>
              <tbody>
                {usersList.map((u) => (
                  <tr key={String(u.id)} className="border-b border-[var(--border)]">
                    <td className="p-2 font-semibold">{String(u.full_name)}</td>
                    <td className="p-2">{String(u.email || u.phone || "—")}</td>
                    <td className="p-2">{String(u.role)}</td>
                    <td className="p-2">
                      <select
                        value={String(u.role)}
                        onChange={(e) => moderate("user_role", Number(u.id), e.target.value)}
                        className="p-1 rounded border border-[var(--border)] bg-[var(--bg)]"
                      >
                        <option value="user">user</option>
                        <option value="verified_publisher">verified_publisher</option>
                        <option value="support_agent">support_agent</option>
                        <option value="village_moderator">village_moderator</option>
                        <option value="district_moderator">district_moderator</option>
                        <option value="super_admin">super_admin</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
