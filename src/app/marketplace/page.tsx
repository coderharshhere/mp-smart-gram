"use client";

import React, { useEffect, useState } from "react";
import { Store, Flag, PlusCircle, ShieldCheck } from "lucide-react";

const CATEGORIES = [
  { id: "", label: "सभी श्रेणियाँ" },
  { id: "produce", label: "कृषि उपज (अनाज/दलहन)" },
  { id: "vegetables", label: "ताज़ी सब्जियाँ" },
  { id: "fruits", label: "फल" },
  { id: "dairy", label: "डेयरी / दूध-घी" },
  { id: "tractor", label: "ट्रैक्टर किराया" },
  { id: "equipment_rental", label: "कृषि यंत्र / हार्वेस्टर" },
  { id: "local_shop", label: "स्थानीय दुकान" },
  { id: "service", label: "ग्रामीण सेवाएँ" },
  { id: "handmade", label: "स्वदेशी / हस्तनिर्मित उत्पाद" },
];

export default function MarketplacePage() {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [district, setDistrict] = useState("");
  const [category, setCategory] = useState("");
  const [q, setQ] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [priceText, setPriceText] = useState("");
  const [qty, setQty] = useState("");
  const [sellerName, setSellerName] = useState("");
  const [sellerPhone, setSellerPhone] = useState("");
  const [fDist, setFDist] = useState("Sidhi");
  const [fVill, setFVill] = useState("");
  const [fCat, setFCat] = useState("produce");

  const load = () => {
    const qs = new URLSearchParams();
    if (district) qs.set("district", district);
    if (category) qs.set("category", category);
    if (q) qs.set("q", q);
    fetch(`/api/marketplace?${qs.toString()}`)
      .then((r) => r.json())
      .then((d) => setItems(d.items || []));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  const submitListing = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/marketplace", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        districtName: fDist,
        villageName: fVill,
        category: fCat,
        title,
        description: desc,
        priceText,
        quantityText: qty,
        sellerName,
        sellerPhone,
      }),
    });
    if (res.ok) {
      setFormOpen(false);
      setTitle("");
      setDesc("");
      load();
    } else {
      const err = await res.json();
      alert(err.error || "Failed");
    }
  };

  return (
    <div className="space-y-6">
      <div className="card-surface p-6">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <div>
            <h1 className="text-2xl font-extrabold flex items-center gap-2 text-green-900 dark:text-green-300">
              <Store className="w-6 h-6 text-green-700" /> ग्रामीण बाजार (Rural Marketplace)
            </h1>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              किसानों की सीधी उपज, सब्जियाँ, डेयरी, ट्रैक्टर/हार्वेस्टर किराया एवं स्थानीय ग्रामीण उत्पाद।
            </p>
          </div>
          <button type="button" onClick={() => setFormOpen(!formOpen)} className="btn-primary text-sm">
            <PlusCircle className="w-4 h-4" /> नया विज्ञापन जोड़ें
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="उत्पाद या सेवा खोजें..." className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm" />
          <input value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="जिला फ़िल्टर (जैसे Sidhi, Indore)" className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm" />
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm">
            {CATEGORIES.map((c) => (
              <option key={c.id || "all"} value={c.id}>{c.label}</option>
            ))}
          </select>
          <button type="button" onClick={load} className="btn-primary text-sm">खोजें</button>
        </div>
      </div>

      {formOpen && (
        <form onSubmit={submitListing} className="card-surface p-6 space-y-3">
          <h2 className="font-bold text-lg">उत्पाद या सेवा सूचीबद्ध करें</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="शीर्षक (जैसे: ताज़ा गेहूं 20 क्विंटल) *" className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm" />
            <select value={fCat} onChange={(e) => setFCat(e.target.value)} className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm">
              {CATEGORIES.filter((c) => c.id).map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
            <input required value={priceText} onChange={(e) => setPriceText(e.target.value)} placeholder="मूल्य (जैसे: ₹2500/क्विंटल) *" className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm" />
            <input required value={fDist} onChange={(e) => setFDist(e.target.value)} placeholder="जिला *" className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm" />
            <input required value={fVill} onChange={(e) => setFVill(e.target.value)} placeholder="गाँव *" className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm" />
            <input value={qty} onChange={(e) => setQty(e.target.value)} placeholder="मात्रा / उपलब्धता" className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm" />
            <input required value={sellerName} onChange={(e) => setSellerName(e.target.value)} placeholder="विक्रेता नाम *" className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm" />
            <input required value={sellerPhone} onChange={(e) => setSellerPhone(e.target.value)} placeholder="10 अंकों का मोबाइल *" className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm" />
          </div>
          <textarea required rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="विवरण लिखें..." className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm" />
          <p className="text-xs text-[var(--text-muted)] flex items-center gap-1">
            <ShieldCheck className="w-4 h-4 text-green-700" /> गोपनीयता सुरक्षा: आपका मोबाइल नंबर सार्वजनिक सूची में आंशिक रूप से छिपाकर (masked) दिखाया जाता है।
          </p>
          <button type="submit" className="btn-primary text-sm">प्रकाशित करें</button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((item) => (
          <div key={String(item.id)} className="card-surface p-5 flex flex-col justify-between gap-3">
            <div>
              <div className="flex justify-between items-start gap-2">
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-green-100 text-green-900">{String(item.category)}</span>
                <span className="font-extrabold text-green-800 dark:text-green-300 text-sm">{String(item.price_text)}</span>
              </div>
              <h3 className="font-bold text-base mt-2">{String(item.title)}</h3>
              <p className="text-xs text-[var(--text-muted)] mt-1">{String(item.description)}</p>
              <div className="mt-2 text-xs">
                <div><strong>स्थान:</strong> {String(item.village_name)}, {String(item.district_name)}</div>
                <div><strong>विक्रेता:</strong> {String(item.seller_name)} ({String(item.seller_contact_masked)})</div>
                {Boolean(item.quantity_text) && <div><strong>मात्रा:</strong> {String(item.quantity_text)}</div>}
              </div>
            </div>
            <div className="pt-2 border-t border-[var(--border)] flex justify-between items-center text-xs">
              <span className="text-[var(--text-muted)]">लेन-देन से पहले सामग्री की जांच स्वयं करें</span>
              <button
                type="button"
                onClick={async () => {
                  await fetch("/api/marketplace", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "report", id: item.id }),
                  });
                  alert("संदिग्ध विज्ञापन की रिपोर्ट दर्ज की गई।");
                }}
                className="text-red-600 inline-flex items-center gap-1 font-semibold"
              >
                <Flag className="w-3.5 h-3.5" /> रिपोर्ट
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
