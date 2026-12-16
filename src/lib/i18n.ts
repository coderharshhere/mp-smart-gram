import type { LanguageCode } from "./types";

export const UI_TEXT: Record<
  LanguageCode,
  {
    brandTitle: string;
    tagline: string;
    independentNotice: string;
    selectVillageTitle: string;
    searchPlaceholder: string;
    gpsDetect: string;
    savePreferred: string;
    needHelpFloat: string;
    lowBandwidth: string;
    darkMode: string;
    nav: {
      home: string;
      gramMitra: string;
      kisanSeva: string;
      mandi: string;
      weather: string;
      schemes: string;
      harshHelper: string;
      more: string;
    };
  }
> = {
  hi: {
    brandTitle: "MP Smart Gram",
    tagline: "डिजिटल गाँव, सशक्त किसान, समृद्ध मध्य प्रदेश",
    independentNotice:
      "स्वतंत्र जन-सूचना एवं डिजिटल सहायता पहल (Harsh Computer) — सरकारी पोर्टल नहीं। सरकारी जानकारी निःशुल्क है।",
    selectVillageTitle: "अपना गाँव और ग्राम पंचायत चुनें",
    searchPlaceholder: "गाँव, ग्राम पंचायत, जिला या पिनकोड खोजें (हिंदी / English)...",
    gpsDetect: "मेरा गाँव (GPS) पहचानें",
    savePreferred: "पसंदीदा गाँव सहेजें",
    needHelpFloat: "मदद चाहिए?",
    lowBandwidth: "कम डेटा मोड",
    darkMode: "डार्क मोड",
    nav: {
      home: "मुख्य पृष्ठ",
      gramMitra: "Gram Mitra AI",
      kisanSeva: "किसान सेवा केंद्र",
      mandi: "मंडी भाव",
      weather: "मौसम",
      schemes: "सरकारी योजनाएँ",
      harshHelper: "Harsh Helper",
      more: "सभी सेवाएँ",
    },
  },
  en: {
    brandTitle: "MP Smart Gram",
    tagline: "Digital Village, Empowered Farmer, Prosperous Madhya Pradesh",
    independentNotice:
      "Independent public-information & assistance initiative (Harsh Computer) — NOT a government portal. Public info is free.",
    selectVillageTitle: "Select Your Village & Gram Panchayat",
    searchPlaceholder: "Search Village, Gram Panchayat, District or Pincode (Hindi / English)...",
    gpsDetect: "Detect Nearest Village (GPS)",
    savePreferred: "Save Preferred Village",
    needHelpFloat: "Need Help?",
    lowBandwidth: "Low Data",
    darkMode: "Theme",
    nav: {
      home: "Home",
      gramMitra: "Gram Mitra AI",
      kisanSeva: "Kisan Seva Kendra",
      mandi: "Mandi Prices",
      weather: "Weather",
      schemes: "Schemes",
      harshHelper: "Harsh Helper",
      more: "All Services",
    },
  },
  hinglish: {
    brandTitle: "MP Smart Gram",
    tagline: "Digital Gaon, Sashakt Kisan, Samriddh Madhya Pradesh",
    independentNotice:
      "Independent public-information & help initiative (Harsh Computer) — sarkari portal nahi hai. Public jankari bilkul muft hai.",
    selectVillageTitle: "Apna Gaon aur Gram Panchayat Chunein",
    searchPlaceholder: "Gaon, Panchayat, Jila ya Pincode khojein...",
    gpsDetect: "GPS se Apna Gaon Khojein",
    savePreferred: "Gaon Save Karein",
    needHelpFloat: "Madad Chahiye?",
    lowBandwidth: "Low Data",
    darkMode: "Theme",
    nav: {
      home: "Home",
      gramMitra: "Gram Mitra AI",
      kisanSeva: "Kisan Seva Kendra",
      mandi: "Mandi Bhav",
      weather: "Mausam",
      schemes: "Yojanaein",
      harshHelper: "Harsh Helper",
      more: "Sabhi Sevaein",
    },
  },
};
