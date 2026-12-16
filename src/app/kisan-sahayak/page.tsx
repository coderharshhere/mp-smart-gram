"use client";

import React, { useState } from "react";
import { Sprout, Camera, AlertTriangle, CheckCircle, PhoneCall, Mic, Volume2 } from "lucide-react";
import type { CropDiagnosisResult } from "@/lib/ai/cropDisease";

export default function KisanSahayakPage() {
  const [cropName, setCropName] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string | null>(null);
  const [result, setResult] = useState<CropDiagnosisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3_500_000) {
      setError("फोटो 3.5 MB से कम आकार की चुनें।");
      return;
    }
    setError("");
    setImageMime(file.type || "image/jpeg");
    const reader = new FileReader();
    reader.onload = () => setImagePreview(String(reader.result || ""));
    reader.readAsDataURL(file);
  };

  const handleVoice = () => {
    const SpeechRec =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (!SpeechRec) return alert("वॉइस इनपुट इस ब्राउज़र में उपलब्ध नहीं है।");
    const rec = new (SpeechRec as new () => {
      lang: string;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      start: () => void;
    })();
    rec.lang = "hi-IN";
    rec.onresult = (e) => {
      const t = e.results?.[0]?.[0]?.transcript || "";
      if (t) setSymptoms((prev) => `${prev} ${t}`.trim());
    };
    rec.start();
  };

  const submitAnalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/ai/crop-disease", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cropName,
          symptomsText: symptoms,
          imageBase64: imagePreview,
          imageMimeType: imageMime,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Analysis failed");
      setResult(data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const speakSummary = () => {
    if (!result || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(result.simpleHindiSummary);
    u.lang = "hi-IN";
    window.speechSynthesis.speak(u);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="card-surface p-6">
        <h1 className="text-2xl font-extrabold flex items-center gap-2 text-green-900 dark:text-green-300">
          <Sprout className="w-6 h-6 text-green-700" /> AI किसान सहायक एवं स्मार्ट फसल रोग पहचान
        </h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          प्रभावित फसल की फोटो अपलोड करें या लक्षण हिंदी में लिखें/बोलें। साथ ही मृदा स्वास्थ्य कार्ड (Soil Health Card) के पोषक तत्वों के लक्षण भी लिख सकते हैं।
        </p>

        <form onSubmit={submitAnalysis} className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold mb-1">फसल का नाम (Crop Name)</label>
              <input
                type="text"
                value={cropName}
                onChange={(e) => setCropName(e.target.value)}
                placeholder="जैसे: गेहूं, धान, सोयाबीन, चना, सरसों, टमाटर..."
                className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold">फसल के लक्षण या प्रश्न (Symptoms / Soil Health Info)</label>
                <button
                  type="button"
                  onClick={handleVoice}
                  className="text-xs text-green-700 font-semibold inline-flex items-center gap-1"
                >
                  <Mic className="w-3.5 h-3.5" /> बोलकर लिखें
                </button>
              </div>
              <textarea
                rows={4}
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
                placeholder="जैसे: नीचे की पत्तियाँ पीली पड़ रही हैं, काले धब्बे दिख रहे हैं, या तना/फली में कीड़ा लगा है..."
                className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm"
              />
            </div>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-semibold">प्रभावित फसल / मृदा कार्ड फोटो (वैकल्पिक)</label>
            <label className="flex flex-col items-center justify-center h-36 rounded-xl border-2 border-dashed border-[var(--border)] bg-[var(--surface-muted)] cursor-pointer p-4 text-center">
              <Camera className="w-7 h-7 text-green-700 mb-1" />
              <span className="text-xs font-semibold">फोटो चुनें या कैमरे से खींचें</span>
              <input type="file" accept="image/*" capture="environment" onChange={handleFile} className="hidden" />
            </label>
            {imagePreview && (
              <div className="flex items-center gap-3">
                <img src={imagePreview} alt="Crop preview" className="h-20 w-20 object-cover rounded-lg border" />
                <button
                  type="button"
                  onClick={() => setImagePreview(null)}
                  className="text-xs text-red-600 font-semibold underline"
                >
                  फोटो हटाएं
                </button>
              </div>
            )}
          </div>

          <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>रासायनिक कीटनाशक का उपयोग केवल कृषि विशेषज्ञ / KVK की पुष्टि के बाद ही करें।</span>
            </div>
            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? "जांच हो रही है..." : "AI से फसल जांच करें"}
            </button>
          </div>
        </form>
        {error && <p className="mt-3 text-sm text-red-600 font-semibold">{error}</p>}
      </div>

      {result && (
        <div className="card-surface p-6 space-y-5">
          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 text-xs sm:text-sm">
            <strong>{result.uncertaintyWarningHi}</strong>
            <div className="mt-1 text-xs text-[var(--text-muted)]">{result.modelConfidenceNote}</div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs text-[var(--text-muted)]">संभावित फसल एवं विश्लेषण स्रोत: {result.providerUsed}</div>
              <h2 className="text-xl font-bold text-green-900 dark:text-green-300">{result.probableCrop}</h2>
            </div>
            <button type="button" onClick={speakSummary} className="px-3 py-2 rounded-xl border border-[var(--border)] text-xs font-semibold inline-flex items-center gap-1.5">
              <Volume2 className="w-4 h-4" /> हिंदी में सुनें
            </button>
          </div>

          <p className="p-4 rounded-xl bg-[var(--surface-muted)] text-sm font-medium">{result.simpleHindiSummary}</p>

          {result.possibleIssues.map((iss, idx) => (
            <div key={idx} className="p-4 rounded-xl border border-[var(--border)] space-y-2.5">
              <div className="flex flex-wrap justify-between gap-2">
                <h3 className="font-bold text-base">{iss.nameHi}</h3>
                <span className="text-xs px-2.5 py-0.5 rounded bg-green-100 text-green-900 font-semibold">{iss.category}</span>
              </div>
              <p className="text-xs text-[var(--text-muted)]">अवलोकन: {iss.symptomsObserved}</p>
              <div>
                <h4 className="text-xs font-bold mb-1">रोकथाम एवं सुरक्षित उपाय (Preventive Measures):</h4>
                <ul className="space-y-1 text-sm">
                  {iss.preventiveMeasuresHi.map((m, mi) => (
                    <li key={mi} className="flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 text-green-700 shrink-0 mt-0.5" />
                      <span>{m}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-xs">
                <strong>अनुमोदित कृषि मार्गदर्शन:</strong> {iss.approvedGuidanceHi}
              </div>
            </div>
          ))}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-xl bg-[var(--surface-muted)]">
              <h4 className="font-bold mb-2">वैकल्पिक संभावनाएँ (Alternative Explanations)</h4>
              <ul className="list-disc pl-5 space-y-1 text-xs">
                {result.alternativeExplanationsHi.map((alt, i) => (
                  <li key={i}>{alt}</li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-xl border border-amber-300 bg-amber-50/60 dark:bg-amber-950/20">
              <h4 className="font-bold mb-1 flex items-center gap-1.5">
                <PhoneCall className="w-4 h-4 text-amber-700" />
                कृषि विशेषज्ञ परामर्श: {result.expertConsultationRequired ? "अत्यंत आवश्यक" : "वैकल्पिक"}
              </h4>
              <p className="text-xs">{result.expertReasonHi}</p>
              <p className="text-xs font-bold mt-2">निःशुल्क किसान कॉल सेंटर: 1800-180-1551</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
