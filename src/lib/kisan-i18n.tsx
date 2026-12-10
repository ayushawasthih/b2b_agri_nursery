"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { CultivarCategory } from "./calc/types";
import { SEED_CULTIVARS } from "./seed-data";

export type KisanLang = "hi" | "en";

export const KISAN_LANG_STORAGE_KEY = "htn_lang_v1";

export interface CultivarI18nCopy {
  name: { hi: string; en: string };
  benefit: { hi: string; en: string };
  harvestBadge: { hi: string; en: string };
}

export const CULTIVAR_I18N: Record<string, CultivarI18nCopy> = {
  "kesar-mango-graft": {
    name: {
      hi: "केसर आम (कलमी पौधा)",
      en: "Kesar Mango (Grafted Plant)",
    },
    benefit: {
      hi: "जूनागढ़ मदर-ब्लॉक से मीठा और ज़्यादा फल देने वाला कलमी आम।",
      en: "Sweet Junagadh mother-block graft with strong early fruiting.",
    },
    harvestBadge: {
      hi: "⏱ 2 साल में फल",
      en: "⏱ Fruits in 2 Yrs",
    },
  },
  "alphonso-ratnagiri-mango": {
    name: {
      hi: "हापुस (अल्फांसो) आम कलमी",
      en: "Alphonso Ratnagiri Mango",
    },
    benefit: {
      hi: "असली रत्नागिरी GI क़िस्म — बाज़ार में सबसे ऊँचा दाम।",
      en: "Authentic Ratnagiri GI scion prized for premium market rates.",
    },
    harvestBadge: {
      hi: "⏱ 2.5 साल में फल",
      en: "⏱ Fruits in 2.5 Yrs",
    },
  },
  "taiwan-pink-guava": {
    name: {
      hi: "ताइवान पिंक अमरूद (कलमी)",
      en: "Taiwan Pink Guava (Grafted)",
    },
    benefit: {
      hi: "घने बाग़ के लिए सबसे बढ़िया — अंदर से गुलाबी और मीठा।",
      en: "Ideal for high-density orchards — sweet pink pulp, heavy yield.",
    },
    harvestBadge: {
      hi: "⏱ 10 माह में फल",
      en: "⏱ Fruits in 10 Mos",
    },
  },
  "bhagwa-pomegranate": {
    name: {
      hi: "सुपर भगवा अनार (सोलापुर)",
      en: "Super Bhagwa Pomegranate",
    },
    benefit: {
      hi: "रोग-प्रतिरोधी और चमकदार लाल दाने — लंबी दूरी के लिए पक्का।",
      en: "Blight-screened deep-red fruit with long shelf life.",
    },
    harvestBadge: {
      hi: "⏱ 14 माह में फल",
      en: "⏱ Fruits in 14 Mos",
    },
  },
  "nagpur-mandarin-budded": {
    name: {
      hi: "नागपुर संतरा (रंगपुर जड़)",
      en: "Nagpur Mandarin Orange",
    },
    benefit: {
      hi: "रंगपुर रूटस्टॉक पर कलमी — रसदार और रोग-मुक्त पौधे।",
      en: "Budded on Rangpur rootstock for healthy, juicy citrus harvests.",
    },
    harvestBadge: {
      hi: "⏱ 2 साल में फल",
      en: "⏱ Fruits in 2 Yrs",
    },
  },
  "grand-naine-banana-tc": {
    name: {
      hi: "जी-9 केला (टिशू कल्चर)",
      en: "Grand Naine G9 Banana",
    },
    benefit: {
      hi: "लैब से तैयार एक-समान पौधे — हर गुच्छा 25–30 किलो तक।",
      en: "Uniform lab-grown plants delivering heavy 25–30 kg bunches.",
    },
    harvestBadge: {
      hi: "⏱ 11 माह में कटाई",
      en: "⏱ Harvest in 11 Mos",
    },
  },
  "arka-rakshak-tomato-plug": {
    name: {
      hi: "अर्का रक्षक F1 टमाटर पौध",
      en: "Arka Rakshak Tomato Tray",
    },
    benefit: {
      hi: "रोग-रोधी कोको-पीट ट्रे पौध — रोपाई के बाद तुरंत पकड़।",
      en: "Disease-tolerant coco-peat plug trays with fast field establishment.",
    },
    harvestBadge: {
      hi: "⏱ 25 दिन में तैयार",
      en: "⏱ Ready in 25 Days",
    },
  },
  "teja-guntur-chilli-plug": {
    name: {
      hi: "S-17 तेजा मिर्च पौध (ट्रे)",
      en: "Teja S-17 Chilli Tray",
    },
    benefit: {
      hi: "इंसेक्ट-नेट में तैयार तेज़ तीखी मिर्च — थ्रिप्स से सुरक्षित।",
      en: "Net-house raised pungent chilli seedlings protected from thrips.",
    },
    harvestBadge: {
      hi: "⏱ 28 दिन में तैयार",
      en: "⏱ Ready in 28 Days",
    },
  },
  "grafted-watermelon-plug": {
    name: {
      hi: "कलमी आइसबॉक्स तरबूज़ पौध",
      en: "Grafted Watermelon Tray",
    },
    benefit: {
      hi: "लौकी जड़ पर कलमी तरबूज़ — उखटा रोग से बचाव और ज़्यादा मिठास।",
      en: "Grafted on bottle-gourd rootstock to prevent wilt & boost yield.",
    },
    harvestBadge: {
      hi: "⏱ 70 दिन में फसल",
      en: "⏱ Harvest in 70 Days",
    },
  },
  "bhima-super-onion-seed": {
    name: {
      hi: "भीमा सुपर प्याज़ बीज (DOGR)",
      en: "Bhima Super Onion Seed",
    },
    benefit: {
      hi: "एक-समान लाल प्याज़ और 4–5 महीने तक सुरक्षित भंडारण।",
      en: "Uniform red bulbs with excellent 4–5 month storage quality.",
    },
    harvestBadge: {
      hi: "⏱ 105 दिन में फसल",
      en: "⏱ Harvest in 105 Days",
    },
  },
  "pkm1-moringa-drumstick-seed": {
    name: {
      hi: "PKM-1 सहजन (मोरिंगा) बीज",
      en: "PKM-1 Moringa Drumstick Seed",
    },
    benefit: {
      hi: "88% अंकुरण गारंटी — 6 महीने में लंबी और मुलायम फलियां।",
      en: "88% germination seed producing long tender pods in 6 months.",
    },
    harvestBadge: {
      hi: "⏱ 6 माह में फली",
      en: "⏱ Pods in 6 Mos",
    },
  },
  "sunhemp-green-manure-seed": {
    name: {
      hi: "सनई (हरी खाद) का बीज",
      en: "Sunhemp Green Manure Seed",
    },
    benefit: {
      hi: "खेत की मिट्टी उपजाऊ बनाएं — प्राकृतिक नाइट्रोजन और खरपतवार नियंत्रण।",
      en: "Enriches orchard soil naturally with nitrogen & organic biomass.",
    },
    harvestBadge: {
      hi: "⏱ 45 दिन में तैयार",
      en: "⏱ Ready in 45 Days",
    },
  },
};

const SEED_DEFAULTS_BY_SLUG = new Map(
  SEED_CULTIVARS.map((c) => [
    c.slug,
    { name: c.name, varietyTag: c.varietyTag },
  ])
);

export function getCultivarCopy(
  slug: string,
  currentName: string,
  currentVarietyTag?: string,
  category?: CultivarCategory
) {
  const entry = CULTIVAR_I18N[slug];
  const seedDefault = SEED_DEFAULTS_BY_SLUG.get(slug);

  const isNameCustomized =
    Boolean(currentName) &&
    (!seedDefault || currentName.trim() !== seedDefault.name.trim());

  const isTagCustomized =
    Boolean(currentVarietyTag) &&
    (!seedDefault ||
      currentVarietyTag!.trim() !== seedDefault.varietyTag.trim());

  const defaultHarvestByCategory =
    category === "plug-tray"
      ? { hi: "⏱ 25–30 दिन में तैयार", en: "⏱ Ready in 25–30 Days" }
      : category === "bulk-seed"
        ? { hi: "⏱ 60–90 दिन में फसल", en: "⏱ Harvest in 60–90 Days" }
        : { hi: "⏱ कलमी / तेज़ फलत", en: "⏱ Grafted Early Fruit" };

  if (!entry) {
    return {
      name: { hi: currentName, en: currentName },
      benefit: {
        hi:
          currentVarietyTag?.trim() ||
          "फार्म-परीक्षित उच्च गुणवत्ता वाले पौधे और बीज।",
        en:
          currentVarietyTag?.trim() ||
          "Farm-tested high-quality nursery stock.",
      },
      harvestBadge: defaultHarvestByCategory,
    };
  }

  return {
    name: isNameCustomized
      ? { hi: currentName, en: currentName }
      : entry.name,
    benefit: isTagCustomized
      ? { hi: currentVarietyTag!, en: currentVarietyTag! }
      : entry.benefit,
    harvestBadge: entry.harvestBadge,
  };
}

export function getUnitCopy(
  unitLabel: "sapling" | "tray" | "kg",
  lang: KisanLang,
  plural = false
): string {
  if (lang === "hi") {
    switch (unitLabel) {
      case "sapling":
        return plural ? "पौधे" : "पौधा";
      case "tray":
        return "ट्रे";
      case "kg":
        return "किलो";
    }
  }
  switch (unitLabel) {
    case "sapling":
      return plural ? "plants" : "plant";
    case "tray":
      return plural ? "trays" : "tray";
    case "kg":
      return "kg";
  }
}

export function getCategoryCopy(
  category: CultivarCategory,
  lang: KisanLang
): string {
  if (lang === "hi") {
    switch (category) {
      case "graft":
        return "फल के पौधे";
      case "plug-tray":
        return "सब्ज़ी की पौध";
      case "bulk-seed":
        return "खेत के बीज";
    }
  }
  switch (category) {
    case "graft":
      return "Fruit Plants";
    case "plug-tray":
      return "Vegetable Seedlings";
    case "bulk-seed":
      return "Crop Seeds";
  }
}

export function getPlainTruckCopy(
  trucksRequired: number,
  utilizationPct: number,
  lang: KisanLang
): string {
  if (trucksRequired <= 0) {
    return lang === "hi"
      ? "🚚 सुरक्षित नर्सरी गाड़ी में डिलीवरी"
      : "🚚 Safe Nursery Truck Delivery";
  }
  if (trucksRequired === 1) {
    return lang === "hi"
      ? `🚚 1 सुरक्षित नर्सरी गाड़ी में डिलीवरी (~${Math.round(utilizationPct)}% लोड)`
      : `🚚 Safe Delivery in 1 Nursery Truck (~${Math.round(utilizationPct)}% full)`;
  }
  return lang === "hi"
    ? `🚚 ${trucksRequired} सुरक्षित नर्सरी गाड़ियों में डिलीवरी`
    : `🚚 Safe Delivery in ${trucksRequired} Nursery Trucks`;
}

export const KISAN_UI = {
  brandTitle: {
    hi: "🌱 किसान हाई-टेक नर्सरी",
    en: "🌱 Kisan Hi-Tech Nursery",
  },
  brandSubtitle: {
    hi: "सीधे फार्म से पक्के पौधे",
    en: "Direct Farm Plants & Seeds",
  },
  callBtn: {
    hi: "📞 बात करें",
    en: "📞 Call Us",
  },
  langToggleLabel: {
    hi: "English",
    en: "🇮🇳 हिंदी",
  },
  callModalTitle: {
    hi: "नर्सरी फार्म से सीधे बात करें",
    en: "Talk Directly With Our Nursery Farm",
  },
  callModalDesc: {
    hi: "पौधों की क्वालिटी, खेत की दूरी या गाड़ी भाड़े के बारे में पूछें या वीडियो कॉल पर लाइव नर्सरी देखें।",
    en: "Ask about plant quality, farm spacing, or truck delivery, or see our live nursery on WhatsApp video call.",
  },
  callDirectBtn: {
    hi: "📞 अभी फ़ोन करें",
    en: "📞 Call Farm Desk Now",
  },
  whatsappVideoBtn: {
    hi: "📹 वीडियो कॉल पर पौधे देखें",
    en: "📹 Watch Live Farm on WhatsApp Video",
  },
  closeLabel: {
    hi: "बंद करें",
    en: "Close",
  },
  heroBadge: {
    hi: "NHB प्रमाणित फार्म नर्सरी",
    en: "NHB Certified Farm Nursery",
  },
  heroHeadline: {
    hi: "असली कलमी फल के पौधे, सब्ज़ी की पौध और बीज",
    en: "True Grafted Fruit Plants, Vegetable Seedlings & Seeds",
  },
  heroSubline: {
    hi: "ऑर्डर देने से पहले WhatsApp वीडियो कॉल पर अपने पौधे लाइव देखें। हमारी गाड़ी से सीधे आपके खेत तक सुरक्षित डिलीवरी।",
    en: "See your plants live on WhatsApp video call before booking. Safe multi-shelf nursery truck delivery straight to your farm.",
  },
  step1Heading: {
    hi: "1. आपको क्या लगाना है? (चुनें)",
    en: "1. What do you want to grow?",
  },
  step2Heading: {
    hi: "2. कितने एकड़ खेत में लगाना है?",
    en: "2. How many acres is your farm?",
  },
  step2Sub: {
    hi: "एकड़ चुनें — अपने आप सही पौधों की संख्या और थोक रेट दिखेगा",
    en: "Tap your farm size to auto-calculate exact plants & bulk rates",
  },
  step3Heading: {
    hi: "3. पौधे व बीज चुनें और पर्ची में जोड़ें",
    en: "3. Pick Plants & Add to Your Quote Slip",
  },
  customQtyPill: {
    hi: "खुद संख्या चुनें",
    en: "Choose Qty Myself",
  },
  addToSlip: {
    hi: "+ पर्ची में जोड़ें",
    en: "+ Add to Slip",
  },
  removeItem: {
    hi: "हटाएं",
    en: "Remove",
  },
  getFirmQuoteBtn: {
    hi: "पक्का रेट पाएं →",
    en: "Get Quote Slip →",
  },
  parchiTitle: {
    hi: "किसान कोटेशन पर्ची बनवाएं",
    en: "Get Your Instant Price Slip",
  },
  parchiSub: {
    hi: "बस 3 जानकारी लिखें — तुरंत पक्का बिल और WhatsApp संदेश तैयार होगा",
    en: "Just 3 quick details — get your printable price slip & WhatsApp booking",
  },
  field1Label: {
    hi: "1. आपका नाम *",
    en: "1. Your Full Name *",
  },
  field1Placeholder: {
    hi: "जैसे: राजेश पटेल",
    en: "e.g. Rajesh Patel",
  },
  field2Label: {
    hi: "2. मोबाइल / WhatsApp नंबर (10 अंक) *",
    en: "2. Mobile / WhatsApp Number (10 digits) *",
  },
  field2Placeholder: {
    hi: "जैसे: 9876543210",
    en: "e.g. 9876543210",
  },
  field3Label: {
    hi: "3. आपका गाँव या ज़िला *",
    en: "3. Your Village / District *",
  },
  field3Placeholder: {
    hi: "जैसे: निफाड़, नासिक (महाराष्ट्र)",
    en: "e.g. Niphad, Nashik",
  },
  gstCheckboxLabel: {
    hi: "सरकारी सब्सिडी या FPO के लिए पक्का GST बिल चाहिए (वैकल्पिक)",
    en: "Need a GST / Subsidy invoice for FPO or bank loan (Optional)",
  },
  firmLabel: {
    hi: "फर्म / FPO / बाग़ का नाम",
    en: "Firm / FPO / Orchard Name",
  },
  gstinLabel: {
    hi: "15-अंक का GSTIN नंबर",
    en: "15-Digit GSTIN Number",
  },
  submitParchiBtn: {
    hi: "पक्का कोटेशन पर्ची बनाएं →",
    en: "Create Price Slip Now →",
  },
  submittingParchiBtn: {
    hi: "आपकी पर्ची बन रही है…",
    en: "Creating your slip…",
  },
  slipTitle: {
    hi: "किसान कोटेशन पर्ची",
    en: "KISAN PRICE QUOTATION SLIP",
  },
  printSlipBtn: {
    hi: "🖨️ पर्ची प्रिंट / PDF सेव करें",
    en: "🖨️ Print / Save PDF Slip",
  },
  sendWhatsappBtn: {
    hi: "💬 WhatsApp पर भेजें और पौधे बुक करें →",
    en: "💬 Send on WhatsApp & Book Plants →",
  },
} as const;

interface KisanI18nContextValue {
  lang: KisanLang;
  setLang: (next: KisanLang) => void;
  toggleLang: () => void;
  t: <T extends { hi: string; en: string }>(copy: T) => string;
}

const KisanI18nContext = createContext<KisanI18nContextValue>({
  lang: "hi",
  setLang: () => {},
  toggleLang: () => {},
  t: (copy) => copy.hi,
});

export function KisanI18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<KisanLang>("hi");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(KISAN_LANG_STORAGE_KEY);
      if (saved === "hi" || saved === "en") {
        setLangState(saved);
      }
    } catch {
      // Ignore storage access errors
    }

    const onStorage = (event: StorageEvent) => {
      if (
        event.key === KISAN_LANG_STORAGE_KEY &&
        (event.newValue === "hi" || event.newValue === "en")
      ) {
        setLangState(event.newValue);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setLang = useCallback((next: KisanLang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(KISAN_LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === "hi" ? "en" : "hi");
  }, [lang, setLang]);

  const t = useCallback(
    <T extends { hi: string; en: string }>(copy: T) => copy[lang],
    [lang]
  );

  const value = useMemo(
    () => ({ lang, setLang, toggleLang, t }),
    [lang, setLang, toggleLang, t]
  );

  return (
    <KisanI18nContext.Provider value={value}>
      {children}
    </KisanI18nContext.Provider>
  );
}

export function useKisanI18n(): KisanI18nContextValue {
  return useContext(KisanI18nContext);
}
