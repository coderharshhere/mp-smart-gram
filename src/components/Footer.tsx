import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-14 border-t border-[var(--border)] bg-[var(--surface)] py-10 px-4 sm:px-6 text-sm">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8">
        <div>
          <h3 className="font-bold text-base text-green-900 dark:text-green-300">MP Smart Gram</h3>
          <p className="mt-2 text-xs text-[var(--text-muted)]">
            डिजिटल गाँव, सशक्त किसान, समृद्ध मध्य प्रदेश।
          </p>
          <p className="mt-2 text-xs text-[var(--text-muted)]">
            पहल एवं संचालन: <strong>Harsh Computer</strong> (Harsh Tiwari)
          </p>
          <p className="mt-2 text-xs text-amber-800 dark:text-amber-300 font-medium">
            अस्वीकरण: यह एक स्वतंत्र जन-सूचना एवं डिजिटल सहायता मंच है, न कि किसी सरकारी विभाग की आधिकारिक वेबसाइट। सरकारी जानकारी निःशुल्क उपलब्ध है।
          </p>
        </div>

        <div>
          <h4 className="font-semibold mb-2">प्रमुख सेवाएँ</h4>
          <ul className="space-y-1.5 text-xs text-[var(--text-muted)]">
            <li><Link href="/gram-mitra" className="hover:underline">Gram Mitra AI (आवाज़ सहायक)</Link></li>
            <li><Link href="/kisan-seva" className="hover:underline">किसान सेवा केंद्र</Link></li>
            <li><Link href="/kisan-sahayak" className="hover:underline">AI किसान सहायक व फसल रोग जांच</Link></li>
            <li><Link href="/mandi" className="hover:underline">मंडी भाव तुलना डैशबोर्ड</Link></li>
            <li><Link href="/weather" className="hover:underline">कृषि मौसम पूर्वानुमान</Link></li>
            <li><Link href="/schemes" className="hover:underline">सरकारी योजना पात्रता खोजक</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-semibold mb-2">गाँव व समुदाय</h4>
          <ul className="space-y-1.5 text-xs text-[var(--text-muted)]">
            <li><Link href="/map" className="hover:underline">गाँव नक्शा एवं सुविधाएँ (OSM)</Link></li>
            <li><Link href="/satellite" className="hover:underline">उपग्रह फसल निगरानी (NDVI)</Link></li>
            <li><Link href="/complaints" className="hover:underline">ग्राम शिकायत एवं फीडबैक</Link></li>
            <li><Link href="/notices" className="hover:underline">डिजिटल ग्राम सूचना पट्ट</Link></li>
            <li><Link href="/marketplace" className="hover:underline">ग्रामीण बाजार (Marketplace)</Link></li>
            <li><Link href="/diary" className="hover:underline">किसान डिजिटल डायरी (P&L)</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-semibold mb-2">पारदर्शिता व सहायता</h4>
          <ul className="space-y-1.5 text-xs text-[var(--text-muted)]">
            <li><Link href="/harsh-helper" className="hover:underline">Harsh Helper – सीधा संपर्क (8435273042)</Link></li>
            <li><Link href="/notifications" className="hover:underline">अलर्ट व सूचना प्राथमिकताएँ</Link></li>
            <li><Link href="/auth" className="hover:underline">खाता / गोपनीयता / डेटा हटाने का अनुरोध</Link></li>
            <li><Link href="/admin" className="hover:underline">प्रशासन व डेटा स्रोत रजिस्ट्री</Link></li>
          </ul>
        </div>
      </div>

      <div className="max-w-7xl mx-auto mt-8 pt-4 border-t border-[var(--border)] flex flex-wrap justify-between gap-2 text-xs text-[var(--text-muted)]">
        <span>© {new Date().getFullYear()} MP Smart Gram • Harsh Computer</span>
        <span>Data Sources: LGD • Open-Meteo • Official Govt Portals</span>
      </div>
    </footer>
  );
}
