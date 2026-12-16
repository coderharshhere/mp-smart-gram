import Link from "next/link";
import {
  MapPin,
  Landmark,
  FileText,
  AlertTriangle,
  ExternalLink,
  CheckCircle2,
  Clock,
  Hammer,
  CalendarClock,
  Info,
} from "lucide-react";
import { getDb } from "@/lib/db";
import { InteractiveMap } from "./InteractiveMap";

function formatInr(val: unknown): string {
  if (val === null || val === undefined || val === "") return "उपलब्ध नहीं (Not Reported)";
  const n = Number(val);
  if (!Number.isFinite(n)) return "उपलब्ध नहीं";
  return `₹${n.toLocaleString("en-IN")}`;
}

export function VillageDashboardView({ villageLgdCode }: { villageLgdCode: number }) {
  const db = getDb();
  const village = db
    .prepare(
      `SELECT v.*,
              d.name_en AS district_name_en, d.name_hi AS district_name_hi, d.slug AS district_slug,
              t.name_en AS tehsil_name_en, t.slug AS tehsil_slug,
              b.name_en AS block_name_en, b.name_hi AS block_name_hi, b.slug AS block_slug, b.janpad_panchayat_name,
              gp.name_en AS gp_name_en, gp.name_hi AS gp_name_hi, gp.slug AS gp_slug
       FROM villages v
       JOIN districts d ON v.district_lgd_code = d.lgd_code
       LEFT JOIN tehsils t ON v.tehsil_lgd_code = t.lgd_code
       LEFT JOIN blocks b ON v.block_lgd_code = b.lgd_code
       LEFT JOIN gram_panchayats gp ON v.gp_lgd_code = gp.lgd_code
       WHERE v.lgd_code = ?`
    )
    .get(villageLgdCode) as Record<string, unknown> | undefined;

  if (!village) {
    return (
      <div className="card-surface p-8 text-center">
        <h1 className="text-xl font-bold">गाँव रिकॉर्ड उपलब्ध नहीं है</h1>
        <p className="text-sm text-[var(--text-muted)] mt-2">
          कृपया मुख्य पृष्ठ से अपना जिला, ब्लॉक और गाँव चुनें।
        </p>
        <Link href="/" className="btn-primary mt-4">मुख्य पृष्ठ पर जाएं</Link>
      </div>
    );
  }

  const gpCode = village.gp_lgd_code ? Number(village.gp_lgd_code) : null;

  const financials = (
    gpCode
      ? db.prepare(`SELECT * FROM gp_financial_summaries WHERE gp_lgd_code = ? ORDER BY financial_year DESC`).all(gpCode)
      : []
  ) as Array<Record<string, unknown>>;

  const projects = db
    .prepare(
      `SELECT * FROM development_projects
       WHERE village_lgd_code = ? OR (? IS NOT NULL AND gp_lgd_code = ?)
       ORDER BY financial_year DESC, id DESC`
    )
    .all(villageLgdCode, gpCode, gpCode) as Array<Record<string, unknown>>;

  const documents = (
    gpCode
      ? db.prepare(`SELECT * FROM gp_documents WHERE gp_lgd_code = ? ORDER BY financial_year DESC`).all(gpCode)
      : []
  ) as Array<Record<string, unknown>>;

  const pois = db
    .prepare(
      `SELECT * FROM map_pois
       WHERE moderation_status = 'approved' AND (village_lgd_code = ? OR district_lgd_code = ?)
       LIMIT 30`
    )
    .all(villageLgdCode, Number(village.district_lgd_code)) as Array<Record<string, unknown>>;

  const notices = db
    .prepare(
      `SELECT * FROM notices
       WHERE village_lgd_code = ? OR (? IS NOT NULL AND gp_lgd_code = ?) OR district_lgd_code = ?
       ORDER BY id DESC LIMIT 6`
    )
    .all(villageLgdCode, gpCode, gpCode, Number(village.district_lgd_code)) as Array<Record<string, unknown>>;

  const complaints = db
    .prepare(
      `SELECT * FROM complaints WHERE moderation_status = 'published' AND village_lgd_code = ? ORDER BY id DESC LIMIT 6`
    )
    .all(villageLgdCode) as Array<Record<string, unknown>>;

  const siblingVillages = (
    gpCode
      ? db.prepare(`SELECT lgd_code, name_en, name_hi, slug FROM villages WHERE gp_lgd_code = ? ORDER BY name_en`).all(gpCode)
      : []
  ) as Array<Record<string, unknown>>;

  // Financial aggregates: preserve NULL vs 0 distinction
  const hasFinancialData = financials.length > 0;
  const totalReceived = hasFinancialData ? financials.reduce((a, r) => a + Number(r.funds_received ?? 0), 0) : null;
  const totalSanctioned = hasFinancialData ? financials.reduce((a, r) => a + Number(r.sanctioned_budget ?? 0), 0) : null;
  const totalExpenditure = hasFinancialData ? financials.reduce((a, r) => a + Number(r.total_expenditure ?? 0), 0) : null;
  const totalBalance = hasFinancialData ? financials.reduce((a, r) => a + Number(r.available_balance ?? 0), 0) : null;

  const statusCounts = {
    completed: projects.filter((p) => p.status === "completed").length,
    ongoing: projects.filter((p) => p.status === "ongoing").length,
    approved_upcoming: projects.filter((p) => p.status === "approved_upcoming").length,
    proposed: projects.filter((p) => p.status === "proposed").length,
    pending_delayed: projects.filter((p) => p.status === "pending_delayed").length,
  };

  const markers = pois.map((p) => ({
    id: String(p.id),
    title: String(p.name_hi || p.name_en),
    subtitle: String(p.category),
    lat: Number(p.latitude),
    lon: Number(p.longitude),
  }));

  return (
    <div className="space-y-6">
      {/* Breadcrumb & LGD Provenance Header */}
      <div className="card-surface p-5 sm:p-6">
        <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-1.5 mb-2">
          <span>मध्य प्रदेश</span> /{" "}
          <span>{String(village.district_name_hi || village.district_name_en)}</span> /{" "}
          <span>तहसील: {String(village.tehsil_name_en || "—")}</span> /{" "}
          <span>ब्लॉक: {String(village.block_name_en || "—")}</span> /{" "}
          <span>ग्राम पंचायत: {String(village.gp_name_en || "असंबद्ध")}</span>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-green-900 dark:text-green-300 flex items-center gap-2">
              <MapPin className="w-6 h-6 text-green-700" />
              {String(village.name_hi || village.name_en)}
              <span className="text-base font-medium text-[var(--text-muted)]">({String(village.name_en)})</span>
            </h1>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-full bg-green-100 text-green-900 font-semibold">
                राजस्व ग्राम LGD कोड: {String(village.lgd_code)}
              </span>
              {gpCode && (
                <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-950 font-semibold">
                  संबद्ध ग्राम पंचायत: {String(village.gp_name_en)} (LGD {gpCode})
                </span>
              )}
              {Boolean(village.pincode) && (
                <span className="px-2.5 py-1 rounded-full bg-[var(--surface-muted)] font-medium">
                  PIN: {String(village.pincode)}
                </span>
              )}
              <span className="px-2.5 py-1 rounded-full bg-[var(--surface-muted)] font-medium">
                स्रोत: {String(village.source_org)} ({String(village.last_synced_at || "").slice(0, 10)})
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link href={`/weather?villageLgd=${village.lgd_code}`} className="px-3 py-2 rounded-xl border border-[var(--border)] text-xs font-semibold">
              गाँव का मौसम
            </Link>
            <Link href={`/mandi?district=${encodeURIComponent(String(village.district_name_en))}`} className="px-3 py-2 rounded-xl border border-[var(--border)] text-xs font-semibold">
              जिले के मंडी भाव
            </Link>
            <Link href="/gram-mitra" className="btn-primary text-xs">
              Gram Mitra से पूछें
            </Link>
          </div>
        </div>

        <p className="mt-3 text-xs text-[var(--text-muted)] flex items-start gap-1.5">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-green-700" />
          <span>
            <strong>राजस्व ग्राम बनाम ग्राम पंचायत:</strong> एक ग्राम पंचायत में एक या अधिक राजस्व ग्राम शामिल हो सकते हैं। वित्तीय फंड और GPDP ग्राम पंचायत स्तर पर, जबकि भूमि/निर्माण स्थल ग्राम स्तर पर दिखाये जाते हैं।
          </span>
        </p>

        {siblingVillages.length > 1 && (
          <div className="mt-3 pt-3 border-t border-[var(--border)] text-xs">
            <span className="font-semibold">इस ग्राम पंचायत ({String(village.gp_name_en)}) के अंतर्गत अन्य राजस्व ग्राम: </span>
            <span className="inline-flex flex-wrap gap-1.5 mt-1">
              {siblingVillages.map((sv) => (
                <Link
                  key={String(sv.lgd_code)}
                  href={`/village/${sv.lgd_code}`}
                  className={`px-2 py-0.5 rounded border ${
                    Number(sv.lgd_code) === villageLgdCode
                      ? "bg-green-700 text-white border-green-700"
                      : "border-[var(--border)] hover:bg-[var(--surface-muted)]"
                  }`}
                >
                  {String(sv.name_hi || sv.name_en)}
                </Link>
              ))}
            </span>
          </div>
        )}
      </div>

      {/* Panchayat Financial Transparency Section */}
      <section className="card-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-lg sm:text-xl font-bold flex items-center gap-2">
            <Landmark className="w-5 h-5 text-green-700" />
            ग्राम पंचायत वित्तीय पारदर्शिता डैशबोर्ड
          </h2>
          <div className="flex gap-2 text-xs">
            <a href="https://egramswaraj.gov.in/" target="_blank" rel="noopener noreferrer" className="text-green-700 dark:text-green-400 font-semibold inline-flex items-center gap-1 hover:underline">
              eGramSwaraj पोर्टल <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <a href="https://mppanchayatdarpan.gov.in/" target="_blank" rel="noopener noreferrer" className="text-green-700 dark:text-green-400 font-semibold inline-flex items-center gap-1 hover:underline">
              MP पंचायत दर्पण <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {!hasFinancialData ? (
          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 text-sm">
            <strong>आधिकारिक वित्तीय डेटा स्थिति:</strong> इस ग्राम पंचायत के लिए eGramSwaraj / MP Panchayat Darpan का सत्यापित वित्तीय विवरण अभी डेटाबेस में आयात नहीं हुआ है (हम शून्य या अनुमानित राशि नहीं दिखाते)। कृपया ऊपर दिए गए आधिकारिक पोर्टल लिंक पर देखें या एडमिन पैनल से सत्यापित CSV अपलोड करें।
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
              <div className="p-4 rounded-xl bg-[var(--surface-muted)]">
                <div className="text-xs text-[var(--text-muted)]">कुल प्राप्त राशि (Funds Received)</div>
                <div className="text-xl font-extrabold text-green-900 dark:text-green-300 mt-1">{formatInr(totalReceived)}</div>
              </div>
              <div className="p-4 rounded-xl bg-[var(--surface-muted)]">
                <div className="text-xs text-[var(--text-muted)]">कुल स्वीकृत बजट (Sanctioned)</div>
                <div className="text-xl font-extrabold mt-1">{formatInr(totalSanctioned)}</div>
              </div>
              <div className="p-4 rounded-xl bg-[var(--surface-muted)]">
                <div className="text-xs text-[var(--text-muted)]">कुल व्यय (Expenditure)</div>
                <div className="text-xl font-extrabold text-amber-800 dark:text-amber-300 mt-1">{formatInr(totalExpenditure)}</div>
              </div>
              <div className="p-4 rounded-xl bg-[var(--surface-muted)]">
                <div className="text-xs text-[var(--text-muted)]">उपलब्ध शेष (Available Balance)</div>
                <div className="text-xl font-extrabold mt-1">{formatInr(totalBalance)}</div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border)] text-left bg-[var(--surface-muted)]">
                    <th className="p-2.5">वित्तीय वर्ष</th>
                    <th className="p-2.5">योजना (Scheme)</th>
                    <th className="p-2.5">प्राप्त राशि</th>
                    <th className="p-2.5">व्यय</th>
                    <th className="p-2.5">शेष</th>
                    <th className="p-2.5">स्रोत / स्थिति</th>
                  </tr>
                </thead>
                <tbody>
                  {financials.map((f) => (
                    <tr key={String(f.id)} className="border-b border-[var(--border)]">
                      <td className="p-2.5 font-semibold">{String(f.financial_year)}</td>
                      <td className="p-2.5">{String(f.scheme_name)}</td>
                      <td className="p-2.5">{formatInr(f.funds_received)}</td>
                      <td className="p-2.5">{formatInr(f.total_expenditure)}</td>
                      <td className="p-2.5">{formatInr(f.available_balance)}</td>
                      <td className="p-2.5 text-xs text-[var(--text-muted)]">
                        {String(f.source_org)} ({String(f.verification_status)})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Development Works Status */}
      <section className="card-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-lg sm:text-xl font-bold">विकास कार्य एवं परियोजनाएँ</h2>
          <span className="text-xs text-[var(--text-muted)]">
            नोट: वित्तीय व्यय % और वास्तविक भौतिक निर्माण प्रगति % को अलग-अलग दिखाया जाता है।
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mb-5 text-xs">
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700" /> पूर्ण कार्य: <strong>{statusCounts.completed}</strong>
          </div>
          <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 flex items-center gap-2">
            <Hammer className="w-4 h-4 text-sky-700" /> प्रगतिरत: <strong>{statusCounts.ongoing}</strong>
          </div>
          <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-indigo-700" /> स्वीकृत आगामी: <strong>{statusCounts.approved_upcoming}</strong>
          </div>
          <div className="p-3 rounded-xl bg-stone-100 dark:bg-stone-800 border border-stone-300 flex items-center gap-2">
            <FileText className="w-4 h-4" /> प्रस्तावित: <strong>{statusCounts.proposed}</strong>
          </div>
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-700" /> लंबित/विलंबित: <strong>{statusCounts.pending_delayed}</strong>
          </div>
        </div>

        {projects.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">
            इस ग्राम / पंचायत के व्यक्तिगत विकास कार्य अभी डेटाबेस में अपलोड नहीं हुए हैं। आधिकारिक रिकॉर्ड eGramSwaraj व MGNREGA पोर्टल पर देखें।
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {projects.map((p) => {
              const sanc = Number(p.sanctioned_amount || 0);
              const exp = Number(p.expenditure_amount || 0);
              const finPct = sanc > 0 ? Math.round((exp / sanc) * 100) : null;
              return (
                <Link
                  key={String(p.id)}
                  href={`/projects/${p.id}`}
                  className="p-4 rounded-xl border border-[var(--border)] hover:shadow-md transition-shadow bg-[var(--bg)]"
                >
                  <div className="flex justify-between items-start gap-2">
                    <h3 className="font-bold text-sm sm:text-base">{String(p.title_hi)}</h3>
                    <span className="text-[11px] px-2 py-0.5 rounded bg-green-100 text-green-900 font-semibold shrink-0">
                      {String(p.status)}
                    </span>
                  </div>
                  <div className="text-xs text-[var(--text-muted)] mt-1">
                    {String(p.scheme_name)} • वर्ष {String(p.financial_year)} • एजेंसी: {String(p.implementation_agency || "GP")}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <div>स्वीकृत: <strong>{formatInr(p.sanctioned_amount)}</strong></div>
                    <div>व्यय: <strong>{formatInr(p.expenditure_amount)}</strong></div>
                    <div>वित्तीय उपयोग: <strong>{finPct !== null ? `${finPct}%` : "N/A"}</strong></div>
                    <div>भौतिक निर्माण प्रगति: <strong>{p.physical_progress_pct != null ? `${p.physical_progress_pct}%` : "रिपोर्ट नहीं"}</strong></div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* GPDP & Audit Documents + Village Map */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="card-surface p-5">
          <h2 className="font-bold text-lg mb-3">GPDP, ऑडिट रिपोर्ट एवं आधिकारिक दस्तावेज़</h2>
          {documents.length === 0 ? (
            <div className="text-sm text-[var(--text-muted)] space-y-2">
              <p>सीधे आधिकारिक सरकारी पोर्टल पर अपनी पंचायत के दस्तावेज़ देखें:</p>
              <div className="flex flex-wrap gap-2">
                <a href="https://egramswaraj.gov.in/" target="_blank" rel="noopener noreferrer" className="px-3 py-2 rounded-lg bg-[var(--surface-muted)] text-xs font-semibold">eGramSwaraj GPDP ↗</a>
                <a href="https://auditonline.gov.in/" target="_blank" rel="noopener noreferrer" className="px-3 py-2 rounded-lg bg-[var(--surface-muted)] text-xs font-semibold">AuditOnline रिपोर्ट ↗</a>
                <a href="https://nrega.nic.in/" target="_blank" rel="noopener noreferrer" className="px-3 py-2 rounded-lg bg-[var(--surface-muted)] text-xs font-semibold">MGNREGA मस्टर रोल ↗</a>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {documents.map((doc) => (
                <a
                  key={String(doc.id)}
                  href={String(doc.document_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block p-3 rounded-xl bg-[var(--surface-muted)] hover:opacity-90"
                >
                  <div className="font-semibold text-sm flex items-center justify-between">
                    <span>{String(doc.title_hi)}</span>
                    <ExternalLink className="w-4 h-4 text-green-700" />
                  </div>
                  <div className="text-xs text-[var(--text-muted)] mt-1">{String(doc.summary_hi || "")}</div>
                </a>
              ))}
            </div>
          )}

          <div className="mt-5 pt-4 border-t border-[var(--border)]">
            <h3 className="font-bold text-sm mb-2">सूचना पट्ट एवं सामुदायिक शिकायतें</h3>
            {notices.slice(0, 2).map((n) => (
              <div key={String(n.id)} className="text-xs p-2.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] mb-2">
                <strong>{String(n.title_hi)}</strong> — {String(n.publisher_name)}
              </div>
            ))}
            {complaints.length > 0 && (
              <div className="mt-2 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-1">
                <AlertTriangle className="w-4 h-4" />
                <span>इस गाँव की {complaints.length} सामुदायिक शिकायतें प्रकाशित हैं।</span>
              </div>
            )}
            <Link href="/complaints" className="inline-block mt-2 text-xs font-semibold text-green-700 hover:underline">
              शिकायत दर्ज करें / ट्रैक करें →
            </Link>
          </div>
        </section>

        <section className="card-surface p-5">
          <h2 className="font-bold text-lg mb-3">गाँव का नक्शा व सार्वजनिक सुविधाएँ (OSM)</h2>
          <InteractiveMap
            centerLat={Number(village.latitude || 23.2599)}
            centerLon={Number(village.longitude || 77.4126)}
            zoom={13}
            markers={markers}
          />
          <p className="text-xs text-[var(--text-muted)] mt-2">
            नोट: जहाँ आधिकारिक ग्राम सीमा पॉलीगॉन सार्वजनिक नहीं हैं, वहां जिला/ग्राम संदर्भ निर्देशांक दिखाए जाते हैं। आप <Link href="/map" className="underline">गाँव नक्शा पृष्ठ</Link> पर स्कूल, आंगनवाड़ी व जल स्रोत जोड़ने का सुझाव दे सकते हैं।
          </p>
        </section>
      </div>
    </div>
  );
}
