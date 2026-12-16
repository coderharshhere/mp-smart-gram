import { getDb } from "../db.ts";
import type { LanguageCode } from "../types.ts";

export interface GramMitraCitation {
  title: string;
  sourceOrg: string;
  url: string;
  reportedDate: string;
}

export interface GramMitraReply {
  answer: string;
  citations: GramMitraCitation[];
  confidence: "grounded" | "needs_official_verification" | "escalate_helper";
  escalateToHelper: boolean;
  helperContext?: {
    serviceName: string;
    contactPerson: string;
    contactPhone: string;
    prefilledMessage: string;
  };
  interactionId: number;
}

function detectIntent(q: string) {
  const s = q.toLowerCase();
  return {
    asksHelper: /(harsh|हर्ष|कंप्यूटर|computer|helpline|सहायता|बात करनी|call|contact|मदद)/.test(s),
    asksFinance: /(पैसा|फंड|बजट|खर्च|fund|budget|money|kitna paisa|कितना पैसा|आया है|balance|audit|ऑडिट)/.test(s),
    asksWorks: /(सड़क|road|विकास|कार्य|अधूरे|incomplete|ongoing|project|नली|तालाब|स्कूल|काम|बनने वाली)/.test(s),
    asksMandi: /(मंडी|भाव|mandi|rate|price|गेहूं|धान|सोयाबीन|चना|सरसों|wheat|soybean|paddy)/.test(s),
    asksScheme: /(सम्मान निधि|pm-kisan|pmkisan|योजना|scheme|फसल बीमा|आवास|पेंशन|kcc|किसान कल्याण|सब्सिडी)/.test(s),
    asksRegistration: /(पंजीयन|e-kyc|ekyc|उपार्जन|खसरा|खतौनी|भूलेख|bhulekh|farmer id|registration)/.test(s),
    asksCropDisease: /(बीमारी|रोग|कीट|पत्ती|पीली|disease|pest|फसल|crop|खाद|उर्वरक|सिंचाई|weather|मौसम)/.test(s),
  };
}

async function maybeRefineWithLLM(
  query: string,
  language: LanguageCode,
  groundedContext: string,
  draftAnswer: string
): Promise<string> {
  const provider = (process.env.AI_PROVIDER || "gemini").toLowerCase();
  const systemPrompt =
    `You are Gram Mitra AI, an honest, rural-friendly assistant for Madhya Pradesh villages & farmers on MP Smart Gram. ` +
    `Respond in ${language === "en" ? "simple English" : language === "hinglish" ? "simple Hinglish" : "simple, respectful Hindi"}. ` +
    `STRICT RULES: Use ONLY the Verified Facts below. NEVER invent rupees, budgets, project names, mandi rates, or URLs not present in Verified Facts. ` +
    `If data is missing for a village, state clearly that verified records are not yet uploaded and point to official portals or Harsh Helper.`;

  if (provider === "gemini" && process.env.GEMINI_API_KEY) {
    try {
      const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: `${systemPrompt}\n\nVerified Facts:\n${groundedContext}\n\nUser Question: ${query}`,
                  },
                ],
              },
            ],
            generationConfig: { temperature: 0.2, maxOutputTokens: 500 },
          }),
        }
      );
      if (res.ok) {
        const json = await res.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text && typeof text === "string") return text.trim();
      }
    } catch {
      // Fallback to grounded template answer
    }
  }

  if (provider === "openai" && process.env.OPENAI_API_KEY) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-4o-mini",
          temperature: 0.2,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: `Verified Facts:\n${groundedContext}\n\nUser Question: ${query}` },
          ],
        }),
      });
      if (res.ok) {
        const json = await res.json();
        const text = json?.choices?.[0]?.message?.content;
        if (text && typeof text === "string") return text.trim();
      }
    } catch {
      // Fallback to grounded template answer
    }
  }

  return draftAnswer;
}

export async function runGramMitra(params: {
  query: string;
  villageLgdCode?: number | null;
  language?: LanguageCode;
  sessionToken?: string;
}): Promise<GramMitraReply> {
  const db = getDb();
  const lang: LanguageCode = params.language || "hi";
  const query = params.query.trim();
  const intent = detectIntent(query);

  const helper = db.prepare("SELECT * FROM helper_config WHERE id = 1").get() as
    | Record<string, string | number>
    | undefined;

  let villageCtx: Record<string, unknown> | undefined;
  if (params.villageLgdCode) {
    villageCtx = db
      .prepare(
        `SELECT v.lgd_code, v.name_en, v.name_hi, v.gp_lgd_code, v.last_synced_at,
                gp.name_en AS gp_name, gp.name_hi AS gp_name_hi,
                b.name_en AS block_name, d.name_en AS district_name, d.name_hi AS district_name_hi
         FROM villages v
         JOIN districts d ON v.district_lgd_code = d.lgd_code
         LEFT JOIN gram_panchayats gp ON v.gp_lgd_code = gp.lgd_code
         LEFT JOIN blocks b ON v.block_lgd_code = b.lgd_code
         WHERE v.lgd_code = ?`
      )
      .get(params.villageLgdCode) as Record<string, unknown> | undefined;
  }

  const citations: GramMitraCitation[] = [];
  const facts: string[] = [];
  const sections: string[] = [];
  let escalate = false;
  let confidence: GramMitraReply["confidence"] = "grounded";

  if (villageCtx) {
    facts.push(
      `Selected Village: ${villageCtx.name_en} (LGD ${villageCtx.lgd_code}), Gram Panchayat: ${villageCtx.gp_name || "Not mapped"}, Block: ${villageCtx.block_name || "-"}, District: ${villageCtx.district_name}`
    );
    citations.push({
      title: `LGD Record: ${villageCtx.name_en}`,
      sourceOrg: "Local Government Directory (LGD)",
      url: "https://lgdirectory.gov.in/",
      reportedDate: String(villageCtx.last_synced_at || "2026-12-08").slice(0, 10),
    });
  }

  if (intent.asksHelper) {
    escalate = true;
    const hName = String(helper?.service_name || "Harsh Computer");
    const hPerson = String(helper?.contact_person || "Harsh Tiwari");
    const hPhone = String(helper?.contact_phone || "8435273042");
    sections.push(
      lang === "en"
        ? `You can directly contact **${hName}** (${hPerson}) on **${hPhone}** for personal digital assistance (independent private service, not a government helpline).`
        : `आप सीधे **${hName}** (${hPerson}) से **${hPhone}** पर कॉल या WhatsApp के माध्यम से सहायता ले सकते हैं। (यह एक स्वतंत्र निजी सहायता सेवा है, सरकारी हेल्पलाइन नहीं।)`
    );
    facts.push(`Harsh Helper: ${hName}, Contact: ${hPerson}, Phone: ${hPhone}`);
  }

  if (intent.asksFinance) {
    if (villageCtx?.gp_lgd_code) {
      const fins = db
        .prepare(
          `SELECT financial_year, scheme_name, funds_received, sanctioned_budget, total_expenditure, available_balance, source_org, source_url, last_synced_at
           FROM gp_financial_summaries WHERE gp_lgd_code = ? ORDER BY financial_year DESC LIMIT 5`
        )
        .all(Number(villageCtx.gp_lgd_code)) as Array<Record<string, unknown>>;

      if (fins.length > 0) {
        const totalRec = fins.reduce((acc, r) => acc + Number(r.funds_received || 0), 0);
        const totalExp = fins.reduce((acc, r) => acc + Number(r.total_expenditure || 0), 0);
        const lines = fins.map(
          (r) =>
            `• ${r.financial_year} (${r.scheme_name}): प्राप्त ₹${Number(r.funds_received || 0).toLocaleString("en-IN")}, खर्च ₹${Number(r.total_expenditure || 0).toLocaleString("en-IN")}`
        );
        sections.push(
          `ग्राम पंचायत **${villageCtx.gp_name}** के उपलब्ध संदर्भ/आयातित वित्तीय रिकॉर्ड के अनुसार कुल प्राप्त राशि ₹${totalRec.toLocaleString("en-IN")} एवं कुल व्यय ₹${totalExp.toLocaleString("en-IN")} दर्ज है:\n${lines.join("\n")}\n*(नोट: नवीनतम आधिकारिक वाउचर हेतु eGramSwaraj / MP Panchayat Darpan लिंक देखें।)*`
        );
        facts.push(`GP Financial rows: ${JSON.stringify(fins)}`);
        citations.push({
          title: `GP Financial Records – ${villageCtx.gp_name}`,
          sourceOrg: String(fins[0].source_org),
          url: String(fins[0].source_url),
          reportedDate: String(fins[0].last_synced_at).slice(0, 10),
        });
      } else {
        confidence = "needs_official_verification";
        escalate = true;
        sections.push(
          `ग्राम पंचायत **${villageCtx.gp_name}** के वित्तीय आंकड़े अभी हमारे स्थानीय डेटाबेस में अपलोड/सिंक नहीं हुए हैं। हम कोई अनुमानित या नकली आंकड़ा नहीं दिखाते। आप आधिकारिक eGramSwaraj या MP Panchayat Darpan पोर्टल पर इसे सीधे देख सकते हैं, या Harsh Helper से सहायता ले सकते हैं।`
        );
        citations.push({
          title: "eGramSwaraj Official Portal",
          sourceOrg: "Ministry of Panchayati Raj",
          url: "https://egramswaraj.gov.in/",
          reportedDate: "Official Portal",
        });
      }
    } else {
      confidence = "needs_official_verification";
      sections.push(
        `कृपया पहले ऊपर 'अपना गाँव चुनें' विकल्प से अपना जिला, ब्लॉक, ग्राम पंचायत और गाँव चुनें, ताकि मैं आपकी पंचायत का सत्यापित फंड और विकास कार्य विवरण दिखा सकूं।`
      );
    }
  }

  if (intent.asksWorks) {
    if (villageCtx?.gp_lgd_code) {
      const works = db
        .prepare(
          `SELECT id, title_hi, title_en, status, scheme_name, sanctioned_amount, physical_progress_pct, source_org, source_url, last_synced_at
           FROM development_projects WHERE gp_lgd_code = ? OR village_lgd_code = ? ORDER BY id DESC LIMIT 6`
        )
        .all(Number(villageCtx.gp_lgd_code), Number(villageCtx.lgd_code)) as Array<Record<string, unknown>>;

      if (works.length > 0) {
        const list = works.map(
          (w) =>
            `• **${w.title_hi}** — स्थिति: \`${w.status}\`, स्वीकृत: ₹${Number(w.sanctioned_amount || 0).toLocaleString("en-IN")}, भौतिक प्रगति: ${w.physical_progress_pct ?? "उपलब्ध नहीं"}%`
        );
        sections.push(`**${villageCtx.name_en} / ${villageCtx.gp_name}** के दर्ज विकास कार्य:\n${list.join("\n")}`);
        facts.push(`Projects: ${JSON.stringify(works)}`);
        citations.push({
          title: `Development Projects – ${villageCtx.gp_name}`,
          sourceOrg: String(works[0].source_org),
          url: String(works[0].source_url),
          reportedDate: String(works[0].last_synced_at).slice(0, 10),
        });
      } else {
        confidence = "needs_official_verification";
        sections.push(
          `ग्राम **${villageCtx.name_en}** के विकास कार्यों का विवरण अभी डेटाबेस में आयात नहीं हुआ है। कृपया आधिकारिक eGramSwaraj या MP Panchayat Darpan देखें।`
        );
        citations.push({
          title: "MP Panchayat Darpan",
          sourceOrg: "Govt of Madhya Pradesh",
          url: "https://mppanchayatdarpan.gov.in/",
          reportedDate: "Official Portal",
        });
      }
    } else {
      confidence = "needs_official_verification";
      sections.push("सड़क और विकास कार्य जानने के लिए कृपया पहले अपना गाँव व ग्राम पंचायत चुनें।");
    }
  }

  if (intent.asksMandi) {
    const cropHint = /(गेहूं|wheat)/i.test(query)
      ? "Wheat"
      : /(धान|paddy)/i.test(query)
      ? "Paddy"
      : /(सोयाबीन|soybean)/i.test(query)
      ? "Soybean"
      : /(चना|gram)/i.test(query)
      ? "Gram"
      : /(सरसों|mustard)/i.test(query)
      ? "Mustard"
      : "";

    const rows = (
      cropHint
        ? db
            .prepare(
              `SELECT district_name, mandi_name, commodity_hi, min_price, max_price, modal_price, reported_date, is_live_api, source_url
               FROM mandi_prices WHERE LOWER(commodity_en) LIKE LOWER(?) ORDER BY is_live_api DESC, reported_date DESC LIMIT 5`
            )
            .all(`%${cropHint}%`)
        : db
            .prepare(
              `SELECT district_name, mandi_name, commodity_hi, min_price, max_price, modal_price, reported_date, is_live_api, source_url
               FROM mandi_prices ORDER BY is_live_api DESC, reported_date DESC LIMIT 5`
            )
            .all()
    ) as Array<Record<string, unknown>>;

    if (rows.length > 0) {
      const isLive = Number(rows[0].is_live_api) === 1;
      const lines = rows.map(
        (r) =>
          `• ${r.mandi_name} (${r.district_name}) – ${r.commodity_hi}: न्यूनतम ₹${r.min_price}, अधिकतम ₹${r.max_price}, **मॉडल ₹${r.modal_price}/क्विंटल** (तिथि: ${r.reported_date})`
      );
      sections.push(
        `${isLive ? "सिंक किए गए मंडी भाव" : "संदर्भ / कैश मंडी भाव (लाइव AGMARKNET कुंजी सेट न होने के कारण इन्हें आज का लाइव भाव न मानें)"}:\n${lines.join("\n")}`
      );
      facts.push(`Mandi rows: ${JSON.stringify(rows)}`);
      citations.push({
        title: "AGMARKNET / MP Mandi Reference",
        sourceOrg: "AGMARKNET / MP Mandi Board",
        url: "https://agmarknet.gov.in/",
        reportedDate: String(rows[0].reported_date),
      });
    }
  }

  if (intent.asksScheme || intent.asksRegistration) {
    const schemeRows = db
      .prepare(`SELECT name_hi, benefits_hi, application_process_hi, official_url FROM schemes LIMIT 4`)
      .all() as Array<Record<string, unknown>>;
    const svcRows = db
      .prepare(`SELECT name_hi, description_hi, official_url FROM kisan_services WHERE id IN ('ksk-pmkisan-reg','ksk-euparjan','ksk-mpbhulekh')`)
      .all() as Array<Record<string, unknown>>;

    const lines = [
      ...schemeRows.map((s) => `• **${s.name_hi}**: ${s.benefits_hi} ([आधिकारिक पोर्टल](${s.official_url}))`),
      ...svcRows.map((k) => `• **${k.name_hi}**: ${k.description_hi} ([पोर्टल](${k.official_url}))`),
    ];
    sections.push(`योजना एवं किसान पंजीयन मार्गदर्शन:\n${lines.join("\n")}\n*(अंतिम पात्रता निर्णय संबंधित सरकारी विभाग द्वारा किया जाता है।)*`);
    facts.push(`Schemes & Services: ${JSON.stringify([...schemeRows, ...svcRows])}`);
    citations.push({
      title: "PM-KISAN & MP e-Uparjan Official Guidance",
      sourceOrg: "Govt of India / Govt of MP",
      url: "https://pmkisan.gov.in/",
      reportedDate: "2026-12-16",
    });
  }

  if (intent.asksCropDisease) {
    sections.push(
      `फसल रोग, कीट या खाद-सिंचाई की सटीक सलाह के लिए आप **AI किसान सहायक (/kisan-sahayak)** पर फसल की साफ फोटो या मिट्टी जांच कार्ड अपलोड कर सकते हैं। गंभीर कीट/रोग उपचार से पहले नजदीकी कृषि विज्ञान केंद्र (KVK) या कृषि अधिकारी से पुष्टि अवश्य करें।`
    );
    citations.push({
      title: "AI Kisan Sahayak & ICAR Advisory",
      sourceOrg: "MP Smart Gram / ICAR Guidelines",
      url: "https://mpkrishi.mp.gov.in/",
      reportedDate: "2026-12-16",
    });
  }

  if (sections.length === 0) {
    confidence = "escalate_helper";
    escalate = true;
    sections.push(
      `इस प्रश्न से संबंधित सत्यापित सरकारी रिकॉर्ड अभी हमारे डेटाबेस में उपलब्ध नहीं है। मैं अनुमान से कोई जानकारी नहीं बनाता। आप किसान सेवा केंद्र (/kisan-seva), योजना खोजक (/schemes) देख सकते हैं या सीधे **Harsh Helper (${helper?.contact_person || "Harsh Tiwari"}: ${helper?.contact_phone || "8435273042"})** से बात कर सकते हैं।`
    );
  }

  const draftAnswer = sections.join("\n\n");
  const finalAnswer = await maybeRefineWithLLM(query, lang, facts.join("\n"), draftAnswer);

  const info = db
    .prepare(
      `INSERT INTO ai_interactions (session_token, village_lgd_code, language, query_text, response_text, citations_json, confidence, escalated_to_helper)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      params.sessionToken || null,
      params.villageLgdCode || null,
      lang,
      query,
      finalAnswer,
      JSON.stringify(citations),
      confidence,
      escalate ? 1 : 0
    );

  const hName = String(helper?.service_name || "Harsh Computer");
  const hPerson = String(helper?.contact_person || "Harsh Tiwari");
  const hPhone = String(helper?.contact_phone || "8435273042");

  return {
    answer: finalAnswer,
    citations,
    confidence,
    escalateToHelper: escalate,
    helperContext: escalate
      ? {
          serviceName: hName,
          contactPerson: hPerson,
          contactPhone: hPhone,
          prefilledMessage: `नमस्ते ${hName}, मुझे ग्राम मित्र AI के माध्यम से सहायता चाहिए।\nग्राम: ${villageCtx?.name_en || "चयनित नहीं"}\nप्रश्न: ${query}`,
        }
      : undefined,
    interactionId: Number(info.lastInsertRowid),
  };
}
