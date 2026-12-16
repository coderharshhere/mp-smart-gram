"use client";

import React, { useState } from "react";
import { Bot, Mic, MicOff, Volume2, Send, ThumbsUp, ThumbsDown, Phone, MessageCircle, ExternalLink } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import type { GramMitraReply } from "@/lib/ai/gramMitra";

const SAMPLE_QUESTIONS = [
  "मेरे गाँव में कितना पैसा आया है?",
  "हमारी पंचायत में कौन से विकास कार्य अधूरे हैं?",
  "किसान सम्मान निधि कैसे मिलेगी?",
  "आज गेहूं का मंडी भाव क्या है?",
  "किसान पंजीयन कैसे होगा?",
  "मुझे हर्ष कंप्यूटर से बात करनी है।",
];

interface MessageItem {
  role: "user" | "assistant";
  text: string;
  reply?: GramMitraReply;
  rated?: number;
}

export default function GramMitraPage() {
  const { lang, preferredVillage, sessionToken } = useApp();
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<MessageItem[]>([
    {
      role: "assistant",
      text: "नमस्ते! मैं **Gram Mitra AI** हूँ। आप हिंदी, English या Hinglish में गाँव विकास, पंचायत बजट, मंडी भाव, सरकारी योजना या खेती से जुड़े सवाल बोलकर या लिखकर पूछ सकते हैं।",
    },
  ]);
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);

  const askQuestion = async (qText?: string) => {
    const query = (qText ?? input).trim();
    if (!query || loading) return;
    setInput("");
    setMessages((prev) => [...prev, { role: "user", text: query }]);
    setLoading(true);
    try {
      const res = await fetch("/api/ai/gram-mitra", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query,
          villageLgdCode: preferredVillage?.lgd_code ?? null,
          language: lang,
          sessionToken,
        }),
      });
      const data = (await res.json()) as GramMitraReply;
      setMessages((prev) => [...prev, { role: "assistant", text: data.answer, reply: data }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: "नेटवर्क त्रुटि हुई। कृपया पुनः प्रयास करें या Harsh Helper (8435273042) से संपर्क करें।" },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const startVoiceInput = () => {
    const SpeechRec =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (!SpeechRec) {
      alert("आपके ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है। कृपया टाइप करें।");
      return;
    }
    const rec = new (SpeechRec as new () => {
      lang: string;
      interimResults: boolean;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    })();
    rec.lang = lang === "en" ? "en-IN" : "hi-IN";
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (e) => {
      const text = e.results?.[0]?.[0]?.transcript || "";
      if (text) setInput(text);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const speakText = (text: string) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const clean = text.replace(/[*#`]/g, "");
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = lang === "en" ? "en-IN" : "hi-IN";
    window.speechSynthesis.speak(u);
  };

  const sendRating = async (idx: number, interactionId: number, rating: 1 | -1) => {
    await fetch("/api/ai/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ interactionId, rating }),
    });
    setMessages((prev) => prev.map((m, i) => (i === idx ? { ...m, rated: rating } : m)));
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="card-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold flex items-center gap-2 text-green-900 dark:text-green-300">
              <Bot className="w-6 h-6 text-green-700" /> AI Voice Assistant – Gram Mitra
            </h1>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              सत्यापित डेटा व सरकारी पोर्टल पर आधारित उत्तर • चयनित गाँव:{" "}
              <strong>{preferredVillage ? `${preferredVillage.name_hi || preferredVillage.name_en} (${preferredVillage.district_name_en})` : "चयनित नहीं (मुख्य पृष्ठ से चुनें)"}</strong>
            </p>
          </div>
          <span className="text-[11px] px-2.5 py-1 rounded bg-green-100 text-green-900 font-semibold">
            Zero-Fabrication RAG • Hindi/English/Hinglish
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {SAMPLE_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => askQuestion(q)}
              className="text-xs px-3 py-1.5 rounded-full bg-[var(--surface-muted)] hover:bg-green-100 dark:hover:bg-green-900/40 border border-[var(--border)] font-medium"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Chat Thread */}
      <div className="card-surface p-4 sm:p-5 space-y-4 min-h-[380px] max-h-[540px] overflow-y-auto">
        {messages.map((m, idx) => (
          <div key={idx} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[88%] rounded-2xl p-4 text-sm whitespace-pre-wrap ${
                m.role === "user"
                  ? "bg-green-800 text-white"
                  : "bg-[var(--surface-muted)] border border-[var(--border)]"
              }`}
            >
              <div>{m.text}</div>

              {m.role === "assistant" && (
                <div className="mt-3 pt-2.5 border-t border-[var(--border)] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => speakText(m.text)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--surface)] border border-[var(--border)] font-semibold"
                    >
                      <Volume2 className="w-3.5 h-3.5" /> सुनें (Voice)
                    </button>

                    {m.reply?.interactionId && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-[var(--text-muted)]">क्या उत्तर उपयोगी था?</span>
                        <button
                          type="button"
                          onClick={() => sendRating(idx, m.reply!.interactionId, 1)}
                          className={`p-1.5 rounded ${m.rated === 1 ? "bg-green-600 text-white" : "bg-[var(--surface)]"}`}
                          aria-label="Helpful"
                        >
                          <ThumbsUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => sendRating(idx, m.reply!.interactionId, -1)}
                          className={`p-1.5 rounded ${m.rated === -1 ? "bg-red-600 text-white" : "bg-[var(--surface)]"}`}
                          aria-label="Needs improvement"
                        >
                          <ThumbsDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {m.reply?.citations && m.reply.citations.length > 0 && (
                    <div className="text-[11px] text-[var(--text-muted)] space-y-1">
                      <div className="font-semibold">संदर्भ एवं स्रोत (Sources):</div>
                      {m.reply.citations.map((c, ci) => (
                        <div key={ci} className="flex items-center gap-1.5 flex-wrap">
                          <span>• {c.title} ({c.sourceOrg}, {c.reportedDate})</span>
                          <a href={c.url} target="_blank" rel="noopener noreferrer" className="text-green-700 dark:text-green-400 inline-flex items-center gap-0.5 underline">
                            पोर्टल <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      ))}
                    </div>
                  )}

                  {m.reply?.escalateToHelper && m.reply.helperContext && (
                    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 text-xs space-y-2">
                      <div className="font-bold">
                        मानवीय सहायता: {m.reply.helperContext.serviceName} ({m.reply.helperContext.contactPerson})
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <a
                          href={`tel:${m.reply.helperContext.contactPhone}`}
                          className="px-3 py-1.5 rounded-lg bg-green-700 text-white font-semibold inline-flex items-center gap-1"
                        >
                          <Phone className="w-3.5 h-3.5" /> कॉल करें ({m.reply.helperContext.contactPhone})
                        </a>
                        <a
                          href={`https://wa.me/91${m.reply.helperContext.contactPhone}?text=${encodeURIComponent(m.reply.helperContext.prefilledMessage)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold inline-flex items-center gap-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> WhatsApp सहायता
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && <div className="text-xs text-[var(--text-muted)]">Gram Mitra AI सत्यापित रिकॉर्ड जांच रहा है...</div>}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          askQuestion();
        }}
        className="card-surface p-3 flex items-center gap-2"
      >
        <button
          type="button"
          onClick={startVoiceInput}
          className={`p-3 rounded-xl border ${
            listening ? "bg-red-600 text-white border-red-600" : "bg-[var(--surface-muted)] border-[var(--border)]"
          }`}
          title="हिंदी में बोलें"
        >
          {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="अपना प्रश्न हिंदी, English या Hinglish में लिखें..."
          className="flex-1 p-2.5 bg-transparent text-sm outline-none"
        />
        <button type="submit" disabled={loading || !input.trim()} className="btn-primary text-sm disabled:opacity-50">
          <Send className="w-4 h-4" /> पूछें
        </button>
      </form>
    </div>
  );
}
