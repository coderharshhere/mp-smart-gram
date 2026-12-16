import type { Metadata, Viewport } from "next";
import { AppProvider } from "@/components/AppProvider";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { FloatingHarshHelper } from "@/components/FloatingHarshHelper";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "MP Smart Gram – डिजिटल गाँव, सशक्त किसान, समृद्ध मध्य प्रदेश",
    template: "%s | MP Smart Gram",
  },
  description:
    "मध्य प्रदेश के प्रत्येक गाँव और ग्राम पंचायत का विकास डैशबोर्ड, AI ग्राम मित्र, किसान सेवा केंद्र, मंडी भाव, मौसम, सरकारी योजनाएँ और Harsh Helper सहायता।",
  manifest: "/manifest.json",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  keywords: [
    "MP Smart Gram",
    "MP Kisan Sahayak",
    "मध्य प्रदेश किसान पंजीयन",
    "ग्राम पंचायत विकास कार्य",
    "मंडी भाव मध्य प्रदेश",
    "MP Bhulekh",
    "Harsh Computer",
  ],
};

export const viewport: Viewport = {
  themeColor: "#166534",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi" suppressHydrationWarning>
      <body className="min-h-screen flex flex-col antialiased" suppressHydrationWarning>
        <AppProvider>
          <Navbar />
          <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-5 sm:py-8">
            {children}
          </main>
          <Footer />
          <FloatingHarshHelper />
        </AppProvider>
      </body>
    </html>
  );
}
