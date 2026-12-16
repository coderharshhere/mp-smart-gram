export interface CropDiagnosisResult {
  probableCrop: string;
  possibleIssues: Array<{
    nameHi: string;
    nameEn: string;
    category: "disease" | "pest" | "nutrient_deficiency" | "abiotic_stress";
    symptomsObserved: string;
    preventiveMeasuresHi: string[];
    approvedGuidanceHi: string;
  }>;
  alternativeExplanationsHi: string[];
  expertConsultationRequired: boolean;
  expertReasonHi: string;
  simpleHindiSummary: string;
  uncertaintyWarningHi: string;
  modelConfidenceNote: string;
  providerUsed: string;
}

const ICAR_GUIDE_RULES: Array<{
  keywords: RegExp;
  crop: string;
  issue: CropDiagnosisResult["possibleIssues"][0];
  alternatives: string[];
  expert: boolean;
}> = [
  {
    keywords: /(पीली|yellow|chlorosis|नाइट्रोजन|nitrogen|गेहूं|wheat|पत्ती पीली)/i,
    crop: "गेहूं / धान (अनाज फसल)",
    issue: {
      nameHi: "नाइट्रोजन की कमी या पीला रतुआ (Yellow Rust) की प्रारंभिक संभावना",
      nameEn: "Possible Nitrogen Deficiency or Early Yellow Rust",
      category: "nutrient_deficiency",
      symptomsObserved: "निचली पत्तियों का पीला पड़ना या धारियों में पीला पाउडर दिखना।",
      preventiveMeasuresHi: [
        "खेत में जल निकासी की जांच करें; अत्यधिक जलभराव से भी पत्तियाँ पीली पड़ती हैं।",
        "उंगली से पत्ती पोंछकर देखें — यदि पीला पाउडर हाथ में लगे तो यह पीला रतुआ फफूंद हो सकता है।",
        "मृदा स्वास्थ्य कार्ड के अनुसार संतुलित यूरिया टॉप-ड्रेसिंग करें।",
      ],
      approvedGuidanceHi:
        "यदि पीला रतुआ (पाउडर) दिखे तो कृषि विज्ञान केंद्र (KVK) द्वारा अनुमोदित फफूंदनाशी की सही मात्रा की पुष्टि लेकर ही छिड़काव करें।",
    },
    alternatives: [
      "खेत में पानी भरने से जड़ सड़न या ऑक्सीजन की कमी",
      "सल्फर या जिंक सूक्ष्म पोषक तत्व की कमी",
      "ठंड / पाला या मौसम परिवर्तन का तनाव",
    ],
    expert: true,
  },
  {
    keywords: /(धब्बे|spot|blight|झुलसा|सड़न|rot|टमाटर|आलू|सोयाबीन|soybean)/i,
    crop: "सोयाबीन / सब्जी / दलहनी फसल",
    issue: {
      nameHi: "पत्ती धब्बा / झुलसा रोग (Leaf Spot / Blight) संभावित",
      nameEn: "Suspected Leaf Spot / Fungal Blight",
      category: "disease",
      symptomsObserved: "पत्तियों पर भूरे/काले गोल या अनियमित धब्बे व किनारों का सूखना।",
      preventiveMeasuresHi: [
        "अत्यधिक प्रभावित सूखी पत्तियों को खेत से हटाकर नष्ट करें।",
        "शाम के समय सिंचाई से बचें ताकि नमी लंबे समय तक पत्तियों पर न रहे।",
        "फसल चक्र अपनाएं और अगली बुवाई में बीज उपचार (Tricoderma आदि) अवश्य करें।",
      ],
      approvedGuidanceHi:
        "रोग की तीव्रता अधिक होने पर बिना विशेषज्ञ सलाह के कोई तेज रासायनिक स्प्रे न करें; स्थानीय कृषि अधिकारी या KVK से पत्ती नमूना दिखाकर अनुमोदित दवा चुनें।",
    },
    alternatives: [
      "पोटेशियम की कमी से पत्तियों के किनारे झुलसना",
      "तेज धूप या गलत मात्रा में छिड़काव से रासायनिक जलन (Phytotoxicity)",
    ],
    expert: true,
  },
  {
    keywords: /(कीड़ा|सुंडी|worm|borer|aphid|माहू|मच्छर|whitefly|सफेद मक्खी|छेद|कुतरा)/i,
    crop: "चना / सरसों / कपास / धान",
    issue: {
      nameHi: "चूसक कीट (माहू/सफेद मक्खी) या फली छेदक सुंडी की संभावना",
      nameEn: "Suspected Sucking Pest (Aphids/Whitefly) or Pod Borer",
      category: "pest",
      symptomsObserved: "पत्तियों का मुड़ना, चिपचिपा पदार्थ, या पत्तियों/फलियों में छेद।",
      preventiveMeasuresHi: [
        "खेत में पीले/नीले चिपचिपे ट्रैप (Yellow Sticky Traps) और फेरोमोन ट्रैप लगाएं।",
        "शुरुआती अवस्था में नीम अर्क (Azadirachtin 1500 ppm, KVK निर्देश अनुसार) जैविक नियंत्रण में सहायक होता है।",
        "खेत के चारों ओर खरपतवार साफ रखें और पक्षियों के बैठने हेतु T-आकार की खूंटियाँ (Bird Perches) लगाएं।",
      ],
      approvedGuidanceHi:
        "कीट संख्या आर्थिक नुकसान स्तर (ETL) से अधिक होने पर ही ICAR/कृषि विभाग द्वारा स्वीकृत कीटनाशक का उपयोग करें; प्रतिबंधित या अत्यधिक जहरीले रसायनों से बचें।",
    },
    alternatives: [
      "मोज़ेक वायरस (विशेषकर सफेद मक्खी द्वारा फैलने वाला पीला मोज़ेक)",
      "पानी की कमी से पत्तियाँ मुड़ना",
    ],
    expert: true,
  },
];

export async function analyzeCropAssistance(params: {
  cropName?: string;
  symptomsText: string;
  imageBase64?: string | null;
  imageMimeType?: string | null;
}): Promise<CropDiagnosisResult> {
  const symptoms = (params.symptomsText || "").trim();
  const crop = (params.cropName || "").trim();

  // Optional Gemini Vision analysis when GEMINI_API_KEY is configured
  if (process.env.GEMINI_API_KEY && params.imageBase64) {
    try {
      const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
      const prompt =
        `You are an ICAR-aligned agricultural crop assistant for Madhya Pradesh farmers. ` +
        `Analyze the crop photo and description. Output strict JSON with keys: ` +
        `probableCrop, issueNameHi, issueNameEn, category (disease|pest|nutrient_deficiency|abiotic_stress), ` +
        `symptomsObserved, preventiveMeasuresHi (array), approvedGuidanceHi, alternativeExplanationsHi (array), ` +
        `expertConsultationRequired (boolean), expertReasonHi, simpleHindiSummary. ` +
        `IMPORTANT: Do NOT invent any numeric confidence percentage. Do NOT recommend banned or unsafe pesticides. ` +
        `User crop hint: "${crop || "unknown"}". Symptoms: "${symptoms || "photo uploaded"}".`;

      const cleanB64 = params.imageBase64.replace(/^data:[^;]+;base64,/, "");
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: prompt },
                  {
                    inline_data: {
                      mime_type: params.imageMimeType || "image/jpeg",
                      data: cleanB64,
                    },
                  },
                ],
              },
            ],
            generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
          }),
        }
      );
      if (res.ok) {
        const json = await res.json();
        const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawText) {
          const parsed = JSON.parse(rawText);
          return {
            probableCrop: parsed.probableCrop || crop || "पहचान अनिश्चित (फोटो आधारित)",
            possibleIssues: [
              {
                nameHi: parsed.issueNameHi || "संभावित फसल समस्या",
                nameEn: parsed.issueNameEn || "Possible Crop Stress",
                category: parsed.category || "disease",
                symptomsObserved: parsed.symptomsObserved || symptoms || "फोटो के लक्षण",
                preventiveMeasuresHi: Array.isArray(parsed.preventiveMeasuresHi)
                  ? parsed.preventiveMeasuresHi
                  : ["खेत की नियमित निगरानी करें और जल निकासी सुधारें।"],
                approvedGuidanceHi:
                  parsed.approvedGuidanceHi || "स्थानीय कृषि विज्ञान केंद्र (KVK) की अनुशंसा के बाद ही उपचार करें।",
              },
            ],
            alternativeExplanationsHi: Array.isArray(parsed.alternativeExplanationsHi)
              ? parsed.alternativeExplanationsHi
              : ["पोषक तत्व की कमी", "सिंचाई या मौसम का तनाव"],
            expertConsultationRequired: Boolean(parsed.expertConsultationRequired ?? true),
            expertReasonHi:
              parsed.expertReasonHi || "रासायनिक उपचार या बड़े क्षेत्र में फैलाव होने पर कृषि विशेषज्ञ की सलाह अनिवार्य है।",
            simpleHindiSummary:
              parsed.simpleHindiSummary || "फोटो के आधार पर प्रारंभिक संभावना दी गई है। कृपया विशेषज्ञ से पुष्टि करें।",
            uncertaintyWarningHi:
              "⚠️ चेतावनी: फोटो आधारित पहचान में प्रकाश, कैमरा स्पष्टता और एक जैसे लक्षणों के कारण अनिश्चितता हो सकती है। यह अंतिम वैज्ञानिक निदान नहीं है।",
            modelConfidenceNote: "कैलिट्रेटेड लैब परीक्षण के बिना संख्यात्मक प्रतिशत विश्वसनीयता (Confidence %) प्रदर्शित नहीं की जाती।",
            providerUsed: `Gemini Vision (${model})`,
          };
        }
      }
    } catch {
      // Fall back safely to ICAR rule advisory
    }
  }

  const combined = `${crop} ${symptoms}`;
  const matched = ICAR_GUIDE_RULES.find((r) => r.keywords.test(combined));

  if (matched) {
    return {
      probableCrop: crop || matched.crop,
      possibleIssues: [matched.issue],
      alternativeExplanationsHi: matched.alternatives,
      expertConsultationRequired: matched.expert,
      expertReasonHi:
        "सटीक दवा और मात्रा तय करने के लिए रासायनिक छिड़काव से पहले अपने जिले के कृषि विज्ञान केंद्र (KVK) या ग्रामीण कृषि विस्तार अधिकारी (RAEO) से जांच अवश्य कराएं।",
      simpleHindiSummary: `${crop || matched.crop} में "${matched.issue.nameHi}" के लक्षण संभावित हैं। पहले रोकथाम के सुरक्षित उपाय अपनाएं और विशेषज्ञ सलाह के बिना तेज कीटनाशक न डालें।`,
      uncertaintyWarningHi:
        "⚠️ महत्वपूर्ण चेतावनी: केवल लक्षण विवरण या फोटो से 100% सटीक रोग पुष्टि संभव नहीं है। बिना लाइव कैलिब्रेटेड विज़न मॉडल या प्रयोगशाला जांच के अंतिम निदान की गारंटी नहीं दी जा सकती।",
      modelConfidenceNote:
        "कैलिट्रेटेड मूल्यांकन मॉडल उपलब्ध न होने के कारण प्रतिशत कॉन्फिडेंस नहीं दिखाया जा रहा है (ICAR/MP कृषि दिशानिर्देश आधारित परामर्श)।",
      providerUsed: "ICAR / MP Krishi Advisory Rule Engine",
    };
  }

  return {
    probableCrop: crop || "फसल का प्रकार स्पष्ट करें",
    possibleIssues: [
      {
        nameHi: "सामान्य फसल तनाव / प्रारंभिक जांच आवश्यक",
        nameEn: "General Crop Stress – Field Inspection Recommended",
        category: "abiotic_stress",
        symptomsObserved: symptoms || "फोटो अपलोड किया गया (स्पष्ट लक्षण विवरण जोड़ें)",
        preventiveMeasuresHi: [
          "प्रभावित पौधों की जड़, तना और पत्ती के नीचे की सतह ध्यान से जांचें।",
          "खेत में पानी जमा न होने दें और नमी संतुलन बनाए रखें।",
          "मिट्टी की जांच (Soil Health Card) के अनुसार संतुलित खाद दें।",
        ],
        approvedGuidanceHi:
          "किसी भी फफूंदनाशी या कीटनाशक का अंधाधुंध उपयोग न करें; स्थानीय कृषि विभाग / KVK हेल्पलाइन 1800-180-1551 पर संपर्क करें।",
      },
    ],
    alternativeExplanationsHi: [
      "सूक्ष्म पोषक तत्व (जिंक, बोरोन, सल्फर) की कमी",
      "कम या अधिक सिंचाई से जड़ तनाव",
      "बीज जनित या प्रारंभिक कीट प्रकोप",
    ],
    expertConsultationRequired: true,
    expertReasonHi: "लक्षण स्पष्ट न होने के कारण कृषि विशेषज्ञ या KVK वैज्ञानिक द्वारा प्रत्यक्ष निरीक्षण आवश्यक है।",
    simpleHindiSummary:
      "आपके द्वारा दिए गए विवरण के आधार पर सटीक रोग तय नहीं किया जा सका। कृपया पत्तियों का रंग, धब्बे या कीट की जानकारी जोड़ें या KVK विशेषज्ञ से संपर्क करें।",
    uncertaintyWarningHi:
      "⚠️ चेतावनी: फोटो या संक्षिप्त विवरण के आधार पर रोग की गारंटी नहीं दी जा सकती। उच्च-जोखिम वाले उपचार के लिए कृषि विशेषज्ञ से सलाह लें।",
    modelConfidenceNote: "प्रतिशत कॉन्फिडेंस केवल मान्य/परीक्षित विज़न मॉडल सक्रिय होने पर ही दिखाया जाता है।",
    providerUsed: "ICAR / MP Krishi Safe Advisory Fallback",
  };
}
