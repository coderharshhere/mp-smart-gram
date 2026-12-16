import Link from "next/link";
import { ExternalLink, ArrowLeft } from "lucide-react";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

function inr(v: unknown) {
  if (v == null || v === "") return "उपलब्ध नहीं (Not Reported)";
  return `₹${Number(v).toLocaleString("en-IN")}`;
}

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const p = db
    .prepare(
      `SELECT p.*, d.name_en AS district_name, gp.name_en AS gp_name, v.name_en AS village_name, v.lgd_code AS village_lgd
       FROM development_projects p
       JOIN districts d ON p.district_lgd_code = d.lgd_code
       LEFT JOIN gram_panchayats gp ON p.gp_lgd_code = gp.lgd_code
       LEFT JOIN villages v ON p.village_lgd_code = v.lgd_code
       WHERE p.id = ?`
    )
    .get(Number(id)) as Record<string, unknown> | undefined;

  if (!p) {
    return (
      <div className="card-surface p-8 text-center">
        <h1 className="text-xl font-bold">परियोजना विवरण नहीं मिला</h1>
        <Link href="/" className="btn-primary mt-4">मुख्य पृष्ठ</Link>
      </div>
    );
  }

  const sanc = Number(p.sanctioned_amount || 0);
  const exp = Number(p.expenditure_amount || 0);
  const financialPct = sanc > 0 ? Math.round((exp / sanc) * 100) : null;

  return (
    <div className="space-y-6">
      <div className="card-surface p-6">
        <Link
          href={p.village_lgd ? `/village/${p.village_lgd}` : "/"}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-green-700 hover:underline mb-3"
        >
          <ArrowLeft className="w-4 h-4" /> गाँव डैशबोर्ड पर वापस जाएं
        </Link>

        <div className="flex flex-wrap justify-between items-start gap-3">
          <div>
            <span className="text-xs px-2.5 py-1 rounded bg-green-100 text-green-900 font-semibold">
              {String(p.category)} • {String(p.scheme_name)}
            </span>
            <h1 className="text-2xl font-extrabold mt-2">{String(p.title_hi)}</h1>
            <p className="text-sm text-[var(--text-muted)]">{String(p.title_en)}</p>
          </div>
          <span className="px-3 py-1.5 rounded-xl bg-amber-100 text-amber-950 font-bold text-xs">
            स्थिति: {String(p.status)}
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-[var(--surface-muted)]">
            <div className="text-xs text-[var(--text-muted)]">स्वीकृत राशि (Sanctioned)</div>
            <div className="text-lg font-extrabold mt-1">{inr(p.sanctioned_amount)}</div>
          </div>
          <div className="p-4 rounded-xl bg-[var(--surface-muted)]">
            <div className="text-xs text-[var(--text-muted)]">जारी राशि (Released)</div>
            <div className="text-lg font-extrabold mt-1">{inr(p.released_amount)}</div>
          </div>
          <div className="p-4 rounded-xl bg-[var(--surface-muted)]">
            <div className="text-xs text-[var(--text-muted)]">कुल व्यय (Expenditure)</div>
            <div className="text-lg font-extrabold text-amber-800 dark:text-amber-300 mt-1">{inr(p.expenditure_amount)}</div>
          </div>
          <div className="p-4 rounded-xl bg-[var(--surface-muted)]">
            <div className="text-xs text-[var(--text-muted)]">भौतिक निर्माण प्रगति (Physical)</div>
            <div className="text-lg font-extrabold text-green-800 dark:text-green-300 mt-1">
              {p.physical_progress_pct != null ? `${p.physical_progress_pct}%` : "आधिकारिक रूप से रिपोर्ट नहीं"}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
              वित्तीय व्यय अनुपात: {financialPct !== null ? `${financialPct}%` : "N/A"} (दोनों अलग हैं)
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div className="p-4 rounded-xl border border-[var(--border)] space-y-2">
            <h2 className="font-bold">प्रशासनिक एवं स्थान विवरण</h2>
            <div><strong>जिला:</strong> {String(p.district_name)}</div>
            <div><strong>ग्राम पंचायत:</strong> {String(p.gp_name || "—")}</div>
            <div><strong>गाँव / कार्य स्थल:</strong> {String(p.work_location || p.village_name || "—")}</div>
            <div><strong>क्रियान्वयन एजेंसी:</strong> {String(p.implementation_agency || "—")}</div>
            <div><strong>प्रशासनिक स्वीकृति क्रमांक:</strong> {String(p.administrative_approval_no || "उपलब्ध नहीं")}</div>
            <div><strong>स्वीकृति तिथि:</strong> {String(p.administrative_approval_date || "उपलब्ध नहीं")}</div>
          </div>

          <div className="p-4 rounded-xl border border-[var(--border)] space-y-2">
            <h2 className="font-bold">डेटा स्रोत एवं सत्यापन (Provenance)</h2>
            <div><strong>स्रोत संस्था:</strong> {String(p.source_org)}</div>
            <div><strong>वित्तीय वर्ष:</strong> {String(p.financial_year)}</div>
            <div><strong>सरकारी रिकॉर्ड ID:</strong> {String(p.gov_record_id || "—")}</div>
            <div><strong>सत्यापन स्थिति:</strong> {String(p.verification_status)}</div>
            <div><strong>अंतिम सिंक तिथि:</strong> {String(p.last_synced_at).slice(0, 10)}</div>
            <a
              href={String(p.source_url)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-green-700 dark:text-green-400 font-semibold hover:underline mt-1"
            >
              आधिकारिक स्रोत पोर्टल देखें <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
