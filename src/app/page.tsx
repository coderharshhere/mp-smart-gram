import Link from "next/link";
import {
  Bot,
  Phone,
  MessageCircle,
  Landmark,
  Wheat,
  CloudSun,
  FileText,
  Map as MapIcon,
  ShieldAlert,
  Store,
  BookOpen,
  Bell,
  Satellite,
  Sprout,
  Search,
  Building2,
} from "lucide-react";
import { getDb } from "@/lib/db";
import { VillageSelector } from "@/components/VillageSelector";
import { PersonalizedHomeBanner } from "@/components/PersonalizedHomeBanner";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const db = getDb();
  const counts = db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM districts) AS districts,
        (SELECT COUNT(*) FROM blocks) AS blocks,
        (SELECT COUNT(*) FROM gram_panchayats) AS gps,
        (SELECT COUNT(*) FROM villages) AS villages,
        (SELECT COUNT(*) FROM schemes) AS schemes,
        (SELECT COUNT(*) FROM kisan_services) AS kisan_services`
    )
    .get() as Record<string, number>;

  const helper = db.prepare(`SELECT * FROM helper_config WHERE id = 1`).get() as
    | Record<string, string | number>
    | undefined;

  const recentProjects = db
    .prepare(
      `SELECT p.id, p.title_hi, p.scheme_name, p.status, p.sanctioned_amount, p.physical_progress_pct,
              d.name_en AS district_name, v.lgd_code AS village_lgd, v.name_en AS village_name
       FROM development_projects p
       JOIN districts d ON p.district_lgd_code = d.lgd_code
       LEFT JOIN villages v ON p.village_lgd_code = v.lgd_code
       ORDER BY p.id DESC LIMIT 4`
    )
    .all() as Array<Record<string, unknown>>;

  const recentNotices = db
    .prepare(
      `SELECT n.id, n.title_hi, n.event_date, n.publisher_name, d.name_en AS district_name
       FROM notices n LEFT JOIN districts d ON n.district_lgd_code = d.lgd_code
       ORDER BY n.id DESC LIMIT 4`
    )
    .all() as Array<Record<string, unknown>>;

  const topMandi = db
    .prepare(
      `SELECT district_name, mandi_name, commodity_hi, min_price, max_price, modal_price, reported_date, is_live_api
       FROM mandi_prices ORDER BY is_live_api DESC, id ASC LIMIT 4`
    )
    .all() as Array<Record<string, unknown>>;

  const phone = String(helper?.contact_phone || "8435273042");
  const waPhone = String(helper?.whatsapp_phone || "918435273042");
  const brand = String(helper?.service_name || "Harsh Computer");
  const person = String(helper?.contact_person || "Harsh Tiwari");

  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="rounded-2xl bg-gradient-to-br from-green-900 via-green-800 to-emerald-900 text-white p-6 sm:p-8 shadow-lg">
        <div className="max-w-4xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-amber-200 text-xs font-semibold mb-3">
            <span>स्वतंत्र जन-सूचना एवं डिजिटल किसान मंच • Harsh Computer</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold leading-snug">
            MP Smart Gram — डिजिटल गाँव, सशक्त किसान, समृद्ध मध्य प्रदेश
          </h1>
          <p className="mt-3 text-sm sm:text-base text-green-100 leading-relaxed">
            मध्य प्रदेश के सभी <strong>{counts.districts} जिलों</strong>, <strong>{counts.blocks} जनपद/ब्लॉक</strong>,{" "}
            <strong>{counts.gps.toLocaleString("en-IN")} ग्राम पंचायतों</strong> और{" "}
            <strong>{counts.villages.toLocaleString("en-IN")} राजस्व ग्रामों</strong> की पारदर्शी जानकारी,{" "}
            AI ग्राम मित्र, किसान सेवा केंद्र, मंडी भाव, मौसम और सीधी मानवीय सहायता एक ही स्थान पर।
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/gram-mitra"
              className="px-4 py-3 rounded-xl bg-amber-400 text-green-950 font-bold text-sm inline-flex items-center gap-2 hover:bg-amber-300"
            >
              <Bot className="w-5 h-5" /> AI ग्राम मित्र से पूछें
            </Link>
            <Link
              href="/kisan-seva"
              className="px-4 py-3 rounded-xl bg-white text-green-900 font-bold text-sm inline-flex items-center gap-2 hover:bg-green-50"
            >
              <Landmark className="w-5 h-5" /> किसान सेवा केंद्र
            </Link>
            <Link
              href="/search"
              className="px-4 py-3 rounded-xl bg-white/15 border border-white/30 text-white font-semibold text-sm inline-flex items-center gap-2 hover:bg-white/20"
            >
              <Search className="w-4 h-4" /> स्मार्ट खोज (हिंदी/English)
            </Link>
          </div>
        </div>
      </section>

      {/* Personalized Logged-in User / Saved Village Quick Bar */}
      <PersonalizedHomeBanner />

      {/* 1. Village Selection System */}
      <VillageSelector />

      {/* 2. Core Service Grid (AI Gram Mitra, Kisan Seva, Schemes, Mandi, Weather, Crop AI, Land Records, Harsh Helper) */}
      <section>
        <h2 className="text-xl font-bold mb-4 text-green-900 dark:text-green-300">
          प्रमुख डिजिटल सेवाएँ (Quick Services)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              href: "/gram-mitra",
              icon: Bot,
              title: "AI ग्राम मित्र (Voice AI)",
              desc: "गाँव का पैसा, सड़क, योजना और खेती के सवाल हिंदी में बोलकर या लिखकर पूछें।",
              color: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200",
            },
            {
              href: "/kisan-seva",
              icon: Landmark,
              title: `किसान सेवा केंद्र (${counts.kisan_services} सेवाएँ)`,
              desc: "PM-KISAN, e-KYC, ई-उपार्जन, Farmer ID, भूलेख खसरा-खतौनी व बीमा लिंक।",
              color: "bg-green-100 text-green-900 dark:bg-green-900/40 dark:text-green-200",
            },
            {
              href: "/kisan-sahayak",
              icon: Sprout,
              title: "AI किसान सहायक व फसल रोग",
              desc: "फसल की फोटो अपलोड करें, संभावित रोग/कीट, पोषक तत्व कमी व सलाह पाएं।",
              color: "bg-lime-100 text-lime-900 dark:bg-lime-900/40 dark:text-lime-200",
            },
            {
              href: "/mandi",
              icon: Wheat,
              title: "मंडी भाव तुलना",
              desc: "गेहूं, धान, सोयाबीन, चना, सरसों के न्यूनतम/अधिकतम/मॉडल भाव व परिवहन अनुमान।",
              color: "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200",
            },
            {
              href: "/weather",
              icon: CloudSun,
              title: "किसान मौसम डैशबोर्ड",
              desc: "7 दिन का लाइव पूर्वानुमान, लू/पाला अलर्ट और सिंचाई-कटाई-स्प्रे सलाह।",
              color: "bg-sky-100 text-sky-900 dark:bg-sky-900/40 dark:text-sky-200",
            },
            {
              href: "/schemes",
              icon: FileText,
              title: `सरकारी योजनाएँ (${counts.schemes}+)`,
              desc: "पात्रता प्रश्नोत्तरी से अपनी योग्य केंद्रीय व म.प्र. सरकारी योजनाएँ खोजें।",
              color: "bg-teal-100 text-teal-900 dark:bg-teal-900/40 dark:text-teal-200",
            },
            {
              href: "/kisan-seva#land-records",
              icon: Building2,
              title: "MP भूलेख व भूमि रिकॉर्ड",
              desc: "खसरा, खतौनी, B-1, नक्शा, नामांतरण व गिरदावरी के सीधे आधिकारिक पोर्टल।",
              color: "bg-stone-200 text-stone-900 dark:bg-stone-800 dark:text-stone-200",
            },
            {
              href: "/harsh-helper",
              icon: Phone,
              title: "Harsh Helper – सीधा सहयोग",
              desc: `${person} (${phone}) से कॉल, WhatsApp या फॉर्म सहायता प्राप्त करें।`,
              color: "bg-orange-100 text-orange-900 dark:bg-orange-900/40 dark:text-orange-200",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.title}
                href={item.href}
                className="card-surface p-4 hover:shadow-md transition-shadow flex flex-col gap-2.5"
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${item.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-base">{item.title}</h3>
                <p className="text-xs text-[var(--text-muted)]">{item.desc}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3. Harsh Helper Highlight Card */}
      <section className="card-surface p-5 sm:p-6 border-2 border-amber-500/70 bg-amber-50/60 dark:bg-amber-950/20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold px-2.5 py-1 rounded bg-amber-200 text-amber-950">
              स्वतंत्र निजी सहायता सेवा • सरकारी हेल्पलाइन नहीं
            </span>
            <h2 className="text-xl font-bold mt-2">Harsh Helper – आपका डिजिटल साथी</h2>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              सेवा प्रदाता: <strong>{brand}</strong> | संपर्क व्यक्ति: <strong>{person}</strong> | मोबाइल:{" "}
              <strong>{phone}</strong>
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              ऑनलाइन फॉर्म भरने, दस्तावेज़ तैयारी, किसान पंजीयन व e-KYC में सहायता के लिए सीधे कॉल या WhatsApp करें। सभी सेवा शुल्क पहले पारदर्शी रूप से बताए जाते हैं।
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <a
              href={`tel:${phone}`}
              className="px-4 py-3 rounded-xl bg-green-700 text-white font-bold text-sm inline-flex items-center gap-2 hover:bg-green-800"
            >
              <Phone className="w-4 h-4" /> कॉल करें ({phone})
            </a>
            <a
              href={`https://wa.me/${waPhone}?text=${encodeURIComponent(`नमस्ते ${brand}, मुझे किसान सेवा के संबंध में सहायता चाहिए।`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-3 rounded-xl bg-emerald-600 text-white font-bold text-sm inline-flex items-center gap-2 hover:bg-emerald-700"
            >
              <MessageCircle className="w-4 h-4" /> WhatsApp चैट
            </a>
            <Link
              href="/harsh-helper"
              className="px-4 py-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] font-semibold text-sm"
            >
              कॉलबैक / शुल्क देखें
            </Link>
          </div>
        </div>
      </section>

      {/* 4. Village Development, Mandi Preview & Village Notices */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="card-surface p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-base">ग्राम विकास कार्य (उदाहरण/संदर्भ)</h2>
            <Link
              href={recentProjects[0]?.village_lgd ? `/village/${recentProjects[0].village_lgd}` : "/mp"}
              className="text-xs text-green-700 dark:text-green-400 font-semibold hover:underline"
            >
              डैशबोर्ड देखें →
            </Link>
          </div>
          <div className="space-y-2.5">
            {recentProjects.map((p) => (
              <Link
                key={String(p.id)}
                href={`/projects/${p.id}`}
                className="block p-3 rounded-xl bg-[var(--surface-muted)] hover:opacity-90"
              >
                <div className="font-semibold text-sm">{String(p.title_hi)}</div>
                <div className="text-xs text-[var(--text-muted)] mt-1 flex flex-wrap justify-between gap-1">
                  <span>{String(p.district_name)} • {String(p.scheme_name)}</span>
                  <span className="font-semibold">
                    भौतिक प्रगति: {String(p.physical_progress_pct ?? "N/A")}%
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-base">मंडी भाव (संदर्भ डेटा)</h2>
            <Link href="/mandi" className="text-xs text-green-700 dark:text-green-400 font-semibold hover:underline">
              सभी मंडी भाव →
            </Link>
          </div>
          <div className="space-y-2.5">
            {topMandi.map((m, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-[var(--surface-muted)]">
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-sm">{String(m.commodity_hi)}</span>
                  <span className="font-bold text-green-800 dark:text-green-300">
                    ₹{String(m.modal_price)}/क्विं.
                  </span>
                </div>
                <div className="text-xs text-[var(--text-muted)] mt-0.5 flex justify-between">
                  <span>{String(m.mandi_name)}</span>
                  <span>{Number(m.is_live_api) ? "Live API" : `संदर्भ (${String(m.reported_date)})`}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-base">ग्राम सूचना पट्ट व समाचार</h2>
            <Link href="/notices" className="text-xs text-green-700 dark:text-green-400 font-semibold hover:underline">
              सभी सूचनाएँ →
            </Link>
          </div>
          <div className="space-y-2.5">
            {recentNotices.map((n) => (
              <div key={String(n.id)} className="p-3 rounded-xl bg-[var(--surface-muted)]">
                <div className="font-semibold text-sm">{String(n.title_hi)}</div>
                <div className="text-xs text-[var(--text-muted)] mt-1">
                  {String(n.district_name || "मध्य प्रदेश")} • {String(n.publisher_name)} ({String(n.event_date || "नवीनतम")})
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Community, Maps, Satellite, Diary & Rural Marketplace */}
      <section>
        <h2 className="text-xl font-bold mb-4 text-green-900 dark:text-green-300">
          नक्शा, उपग्रह, बाजार व किसान उपकरण
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { href: "/map", icon: MapIcon, title: "गाँव का नक्शा (OSM)", sub: "स्कूल, आंगनवाड़ी, तालाब" },
            { href: "/satellite", icon: Satellite, title: "उपग्रह निगरानी", sub: "NDVI फसल व सूखा सूचक" },
            { href: "/complaints", icon: ShieldAlert, title: "शिकायत दर्ज करें", sub: "सड़क, पानी, बिजली समस्या" },
            { href: "/marketplace", icon: Store, title: "ग्रामीण बाजार", sub: "उपज, ट्रैक्टर किराया" },
            { href: "/diary", icon: BookOpen, title: "किसान डिजिटल डायरी", sub: "खर्च व लाभ-हानि हिसाब" },
            { href: "/notifications", icon: Bell, title: "अलर्ट सेवा", sub: "मौसम, मंडी व योजना अलर्ट" },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.href}
                href={card.href}
                className="card-surface p-4 hover:shadow-md transition-shadow text-center flex flex-col items-center gap-2"
              >
                <Icon className="w-6 h-6 text-green-700 dark:text-green-400" />
                <div className="font-bold text-sm">{card.title}</div>
                <div className="text-[11px] text-[var(--text-muted)]">{card.sub}</div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
