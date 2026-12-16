import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const occupation = sp.get("occupation") || ""; // farmer | sharecropper | student | laborer | woman
  const isMp = sp.get("mpResident") !== "false";
  const ownsLand = sp.get("ownsLand") === "true";
  const kutchaHouse = sp.get("kutchaHouse") === "true";
  const bplOrLowIncome = sp.get("bpl") === "true";
  const gender = sp.get("gender") || "";
  const category = sp.get("category") || "";

  const db = getDb();
  const rows = db.prepare(`SELECT * FROM schemes ORDER BY level ASC, name_en ASC`).all() as Array<
    Record<string, unknown>
  >;

  const schemes = rows.map((r) => {
    const elig = JSON.parse(String(r.eligibility_json || "{}"));
    let score = 50;
    const matchReasons: string[] = [];

    if (r.level === "state_mp" && !isMp) {
      score = 0;
    } else {
      if (elig.occupations && occupation) {
        if (elig.occupations.includes(occupation)) {
          score += 35;
          matchReasons.push("आपके व्यवसाय से मेल खाती है");
        } else {
          score -= 30;
        }
      }
      if (elig.landowner_required) {
        if (ownsLand) {
          score += 25;
          matchReasons.push("भूमिधारक किसान पात्रता अनुसार");
        } else {
          score -= 35;
        }
      }
      if (elig.kutcha_house) {
        if (kutchaHouse) {
          score += 35;
          matchReasons.push("कच्चा/आवासहीन स्थिति के लिए लागू");
        } else {
          score -= 30;
        }
      }
      if (elig.bpl_or_vulnerable && bplOrLowIncome) {
        score += 25;
        matchReasons.push("सामाजिक सुरक्षा/बीपीएल श्रेणी");
      }
      if (elig.gender && gender && elig.gender === gender) {
        score += 35;
        matchReasons.push("महिला कल्याण योजना");
      } else if (elig.gender && gender && elig.gender !== gender) {
        score = 0;
      }
    }

    return {
      ...r,
      eligibility: elig,
      required_docs: JSON.parse(String(r.required_docs_json || "[]")),
      matchScore: Math.max(0, Math.min(100, score)),
      matchReasons,
    };
  });

  const filtered = category
    ? schemes.filter((s: Record<string, unknown>) => s.category === category)
    : schemes;

  filtered.sort((a, b) => b.matchScore - a.matchScore);

  return NextResponse.json({
    schemes: filtered,
    disclaimer:
      "यह उपकरण केवल प्रारंभिक मार्गदर्शन के लिए है। किसी भी योजना की अंतिम पात्रता एवं स्वीकृति का निर्णय संबंधित सरकारी विभाग/अधिकारी द्वारा दस्तावेज़ सत्यापन के बाद किया जाता है।",
  });
}
