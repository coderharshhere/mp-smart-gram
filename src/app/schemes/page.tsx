"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { FileText, ExternalLink, CheckCircle, AlertCircle } from "lucide-react";

export default function SchemesPage() {
  const [occupation, setOccupation] = useState("farmer");
  const [ownsLand, setOwnsLand] = useState(true);
  const [kutchaHouse, setKutchaHouse] = useState(false);
  const [bpl, setBpl] = useState(false);
  const [gender, setGender] = useState("male");
  const [category, setCategory] = useState("");
  const [schemes, setSchemes] = useState<Array<Record<string, unknown>>>([]);
  const [disclaimer, setDisclaimer] = useState("");

  const fetchSchemes = async () => {
    const qs = new URLSearchParams({
      occupation,
      ownsLand: String(ownsLand),
      kutchaHouse: String(kutchaHouse),
      bpl: String(bpl),
      gender,
      mpResident: "true",
      category,
    });
    const res = await fetch(`/api/schemes?${qs.toString()}`);
    const data = await res.json();
    setSchemes(data.schemes || []);
    setDisclaimer(data.disclaimer || "");
  };

  useEffect(() => {
    fetchSchemes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [occupation, ownsLand, kutchaHouse, bpl, gender, category]);

  return (
    <div className="space-y-6">
      <div className="card-surface p-6">
        <h1 className="text-2xl font-extrabold flex items-center gap-2 text-green-900 dark:text-green-300">
          <FileText className="w-6 h-6 text-green-700" /> सरकारी योजना पात्रता खोजक (Scheme Finder)
        </h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          अपनी स्थिति चुनें और मध्य प्रदेश एवं केंद्र सरकार की संभावित योजनाओं की जानकारी व आधिकारिक लिंक प्राप्त करें।
        </p>

        {/* Questionnaire */}
        <div className="mt-4 p-4 rounded-xl bg-[var(--surface-muted)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-sm">
          <div>
            <label className="block text-xs font-semibold mb-1">मुख्य व्यवसाय / भूमिका</label>
            <select
              value={occupation}
              onChange={(e) => setOccupation(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)]"
            >
              <option value="farmer">किसान (Farmer)</option>
              <option value="sharecropper">बटाईदार किसान</option>
              <option value="laborer">ग्रामीण श्रमिक (मनरेगा)</option>
              <option value="student">विद्यार्थी (Student)</option>
              <option value="woman">गृहिणी / महिला आजीविका</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">लिंग (Gender)</label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)]"
            >
              <option value="male">पुरुष</option>
              <option value="female">महिला</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">योजना श्रेणी</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)]"
            >
              <option value="">सभी श्रेणियाँ</option>
              <option value="income_support">किसान आय सहायता</option>
              <option value="insurance">फसल बीमा</option>
              <option value="credit">किसान ऋण (KCC)</option>
              <option value="housing">आवास (PMAY-G)</option>
              <option value="machinery">कृषि यंत्र अनुदान</option>
              <option value="irrigation">सिंचाई व सोलर पंप</option>
              <option value="pension">पेंशन</option>
              <option value="health">स्वास्थ्य (आयुष्मान)</option>
              <option value="food_security">राशन एवं खाद्य सुरक्षा</option>
              <option value="education">छात्रवृत्ति</option>
              <option value="women_livelihood">महिला एवं रोजगार</option>
            </select>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold pt-4 cursor-pointer">
            <input type="checkbox" checked={ownsLand} onChange={(e) => setOwnsLand(e.target.checked)} />
            मेरे पास कृषि भूमि (खसरा) है
          </label>

          <div className="space-y-1.5 pt-2 text-xs font-semibold">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={kutchaHouse} onChange={(e) => setKutchaHouse(e.target.checked)} />
              कच्चा मकान / आवास आवश्यकता
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={bpl} onChange={(e) => setBpl(e.target.checked)} />
              बीपीएल / सामाजिक सुरक्षा पात्रता
            </label>
          </div>
        </div>

        {disclaimer && (
          <div className="mt-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <span>{disclaimer}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {schemes.map((s) => (
          <div key={String(s.id)} className="card-surface p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-green-100 text-green-900">
                    {s.level === "state_mp" ? "मध्य प्रदेश योजना" : "केंद्रीय योजना"}
                  </span>
                  <h2 className="font-bold text-lg mt-1">{String(s.name_hi)}</h2>
                  <div className="text-xs text-[var(--text-muted)]">{String(s.name_en)}</div>
                </div>
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[var(--surface-muted)]">
                  मिलान: {String(s.matchScore)}%
                </span>
              </div>

              <p className="text-sm">{String(s.description_hi)}</p>
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-xs">
                <strong>लाभ:</strong> {String(s.benefits_hi)}
              </div>

              <div className="text-xs">
                <strong>आवश्यक दस्तावेज़:</strong>{" "}
                {(s.required_docs as string[]).map((doc, i) => (
                  <span key={i} className="inline-block mr-1.5 mb-1 px-2 py-0.5 rounded bg-[var(--surface-muted)]">
                    {doc}
                  </span>
                ))}
              </div>

              <div className="text-xs text-[var(--text-muted)]">
                <strong>आवेदन प्रक्रिया:</strong> {String(s.application_process_hi)}
              </div>

              <div className="text-xs text-[var(--text-muted)]">
                <strong>तिथि:</strong> {String(s.open_date || "निरंतर")} – {String(s.close_date || "नियमानुसार")} •{" "}
                <span className="text-green-800 dark:text-green-300 font-semibold">{String(s.latest_announcement_hi || "")}</span>
              </div>

              {(s.matchReasons as string[])?.length > 0 && (
                <div className="flex flex-wrap gap-1.5 text-[11px] text-green-800 dark:text-green-300">
                  {(s.matchReasons as string[]).map((mr, i) => (
                    <span key={i} className="inline-flex items-center gap-1">
                      <CheckCircle className="w-3.5 h-3.5" /> {mr}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[var(--border)] flex flex-wrap gap-2">
              <a
                href={String(s.official_url)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary text-xs"
              >
                आधिकारिक पोर्टल पर आवेदन करें <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <Link
                href={`/harsh-helper?service=${encodeURIComponent(String(s.name_hi))}`}
                className="px-3 py-2.5 rounded-xl border border-[var(--border)] text-xs font-semibold"
              >
                Harsh Helper सहायता लें
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
