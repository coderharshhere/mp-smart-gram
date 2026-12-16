import type { Metadata } from "next";
import { getDb } from "@/lib/db";
import { VillageDashboardView } from "@/components/VillageDashboardView";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lgdCode: string }>;
}): Promise<Metadata> {
  const { lgdCode } = await params;
  const db = getDb();
  const v = db
    .prepare(
      `SELECT v.name_en, v.name_hi, d.name_en AS district_name
       FROM villages v JOIN districts d ON v.district_lgd_code = d.lgd_code
       WHERE v.lgd_code = ?`
    )
    .get(Number(lgdCode)) as Record<string, string> | undefined;

  if (!v) return { title: "गाँव डैशबोर्ड" };
  return {
    title: `${v.name_hi || v.name_en} (${v.district_name}) ग्राम पंचायत विकास व सरकारी योजना डैशबोर्ड`,
    description: `${v.name_en}, ${v.district_name}, Madhya Pradesh Panchayat development works, funds, GPDP, mandi prices & Kisan Seva Kendra.`,
  };
}

export default async function VillageLgdPage({ params }: { params: Promise<{ lgdCode: string }> }) {
  const { lgdCode } = await params;
  return <VillageDashboardView villageLgdCode={Number(lgdCode)} />;
}
