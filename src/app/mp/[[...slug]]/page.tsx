import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/lib/db";
import { VillageDashboardView } from "@/components/VillageDashboardView";

export const dynamic = "force-dynamic";

function resolveVillageFromSlug(slugParts: string[], lgdParam?: string) {
  const db = getDb();
  if (lgdParam && Number.isFinite(Number(lgdParam))) {
    const row = db
      .prepare(`SELECT lgd_code, name_en, name_hi FROM villages WHERE lgd_code = ?`)
      .get(Number(lgdParam)) as Record<string, unknown> | undefined;
    if (row) return { village: row, district: null };
  }

  const [districtSlug, blockSlug, gpSlug, villageSlug] = slugParts;
  if (districtSlug && villageSlug) {
    const row = db
      .prepare(
        `SELECT v.lgd_code, v.name_en, v.name_hi
         FROM villages v
         JOIN districts d ON v.district_lgd_code = d.lgd_code
         LEFT JOIN blocks b ON v.block_lgd_code = b.lgd_code
         LEFT JOIN gram_panchayats gp ON v.gp_lgd_code = gp.lgd_code
         WHERE d.slug = ? AND v.slug = ?
           AND (? IS NULL OR b.slug = ?)
           AND (? IS NULL OR gp.slug = ?)
         LIMIT 1`
      )
      .get(
        districtSlug,
        villageSlug,
        blockSlug || null,
        blockSlug || null,
        gpSlug || null,
        gpSlug || null
      ) as Record<string, unknown> | undefined;
    if (row) return { village: row, district: null };
  }

  if (districtSlug) {
    const dist = db
      .prepare(`SELECT lgd_code, name_en, name_hi, slug FROM districts WHERE slug = ?`)
      .get(districtSlug) as Record<string, unknown> | undefined;
    return { village: null, district: dist || null };
  }

  return { village: null, district: null };
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug?: string[] }>;
  searchParams: Promise<{ lgd?: string }>;
}): Promise<Metadata> {
  const { slug = [] } = await params;
  const { lgd } = await searchParams;
  const { village, district } = resolveVillageFromSlug(slug, lgd);

  if (village) {
    return {
      title: `${village.name_hi || village.name_en} ग्राम पंचायत विकास कार्य व योजनाएँ`,
      description: `${village.name_en} Panchayat development works, GPDP, funds & farmer assistance on MP Smart Gram.`,
    };
  }
  if (district) {
    return {
      title: `${district.name_hi || district.name_en} जिला – ब्लॉक, ग्राम पंचायत एवं गाँव सूची`,
    };
  }
  return { title: "मध्य प्रदेश के जिले एवं गाँव" };
}

export default async function MpHierarchyPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug?: string[] }>;
  searchParams: Promise<{ lgd?: string }>;
}) {
  const { slug = [] } = await params;
  const { lgd } = await searchParams;
  const { village, district } = resolveVillageFromSlug(slug, lgd);

  if (village) {
    return <VillageDashboardView villageLgdCode={Number(village.lgd_code)} />;
  }

  const db = getDb();
  if (district) {
    const blocks = db
      .prepare(`SELECT lgd_code, name_en, name_hi, slug FROM blocks WHERE district_lgd_code = ? ORDER BY name_en`)
      .all(Number(district.lgd_code)) as Array<Record<string, unknown>>;

    const sampleVillages = db
      .prepare(
        `SELECT v.lgd_code, v.name_en, v.name_hi, v.slug, b.slug AS block_slug, gp.slug AS gp_slug
         FROM villages v
         LEFT JOIN blocks b ON v.block_lgd_code = b.lgd_code
         LEFT JOIN gram_panchayats gp ON v.gp_lgd_code = gp.lgd_code
         WHERE v.district_lgd_code = ? ORDER BY v.name_en LIMIT 80`
      )
      .all(Number(district.lgd_code)) as Array<Record<string, unknown>>;

    return (
      <div className="space-y-6">
        <div className="card-surface p-6">
          <h1 className="text-2xl font-bold">
            जिला {String(district.name_hi || district.name_en)} ({String(district.name_en)})
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            जनपद/ब्लॉक ({blocks.length}) एवं प्रमुख ग्राम सूची। किसी भी गाँव का पूर्ण डैशबोर्ड देखने के लिए क्लिक करें।
          </p>
        </div>

        <div className="card-surface p-5">
          <h2 className="font-bold text-lg mb-3">जनपद / विकास खंड (Blocks)</h2>
          <div className="flex flex-wrap gap-2">
            {blocks.map((b) => (
              <span key={String(b.lgd_code)} className="px-3 py-1.5 rounded-lg bg-[var(--surface-muted)] text-xs font-semibold">
                {String(b.name_hi || b.name_en)} (LGD {String(b.lgd_code)})
              </span>
            ))}
          </div>
        </div>

        <div className="card-surface p-5">
          <h2 className="font-bold text-lg mb-3">गाँव सूची (प्रथम 80 — सभी गाँव खोजने हेतु मुख्य खोज का उपयोग करें)</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 text-sm">
            {sampleVillages.map((v) => (
              <Link
                key={String(v.lgd_code)}
                href={`/mp/${district.slug}/${v.block_slug || "block"}/${v.gp_slug || "gp"}/${v.slug}?lgd=${v.lgd_code}`}
                className="p-2.5 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)]"
              >
                <div className="font-semibold">{String(v.name_hi || v.name_en)}</div>
                <div className="text-[11px] text-[var(--text-muted)]">LGD {String(v.lgd_code)}</div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const allDistricts = db
    .prepare(`SELECT lgd_code, name_en, name_hi, slug FROM districts ORDER BY name_en`)
    .all() as Array<Record<string, unknown>>;

  return (
    <div className="card-surface p-6">
      <h1 className="text-2xl font-bold mb-4">मध्य प्रदेश के समस्त जिले ({allDistricts.length})</h1>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {allDistricts.map((d) => (
          <Link
            key={String(d.lgd_code)}
            href={`/mp/${d.slug}`}
            className="p-3 rounded-xl border border-[var(--border)] hover:bg-[var(--surface-muted)] font-semibold text-sm"
          >
            {String(d.name_hi || d.name_en)} <span className="text-xs font-normal text-[var(--text-muted)]">({String(d.name_en)})</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
