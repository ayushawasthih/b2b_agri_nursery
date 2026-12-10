import type {
  CultivarCategory,
  PolybagSize,
  TruckloadResult,
} from "./calc/types";

export const BUYER_TYPES = [
  "orchardist",
  "fpo",
  "sub-nursery",
  "tender",
] as const;
export type BuyerType = (typeof BUYER_TYPES)[number];

export const TRANSPORT_MODES = [
  "nursery-multideck",
  "ex-nursery-pickup",
] as const;
export type TransportMode = (typeof TRANSPORT_MODES)[number];

export const BUYER_TYPE_LABELS: Record<BuyerType, string> = {
  orchardist: "Commercial Orchardist",
  fpo: "Farmer Producer Org (FPO)",
  "sub-nursery": "Sub-Nursery / Agri-Dealer",
  tender: "Govt. / Institutional Tender",
};

export const TRANSPORT_MODE_LABELS: Record<TransportMode, string> = {
  "nursery-multideck": "Nursery Multi-Deck Arrangement",
  "ex-nursery-pickup": "Ex-Nursery Buyer Pickup",
};

export const DISPATCH_WINDOWS = [
  "Immediate (Ready Lots)",
  "Within 15 Days",
  "15–30 Days (Post Hardening)",
  "30–60 Days (Seasonal Planting)",
] as const;

export const INDIAN_STATES = [
  "Andhra Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Tamil Nadu",
  "Telangana",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
] as const;

export const GSTIN_STATE_CODES: Record<string, string> = {
  "01": "Jammu & Kashmir",
  "02": "Himachal Pradesh",
  "03": "Punjab",
  "04": "Chandigarh",
  "05": "Uttarakhand",
  "06": "Haryana",
  "07": "Delhi",
  "08": "Rajasthan",
  "09": "Uttar Pradesh",
  "10": "Bihar",
  "11": "Sikkim",
  "12": "Arunachal Pradesh",
  "13": "Nagaland",
  "14": "Manipur",
  "15": "Mizoram",
  "16": "Tripura",
  "17": "Meghalaya",
  "18": "Assam",
  "19": "West Bengal",
  "20": "Jharkhand",
  "21": "Odisha",
  "22": "Chhattisgarh",
  "23": "Madhya Pradesh",
  "24": "Gujarat",
  "25": "Daman & Diu (Legacy)",
  "26": "Dadra & Nagar Haveli and Daman & Diu",
  "27": "Maharashtra",
  "28": "Andhra Pradesh (Pre-Bifurcation)",
  "29": "Karnataka",
  "30": "Goa",
  "31": "Lakshadweep",
  "32": "Kerala",
  "33": "Tamil Nadu",
  "34": "Puducherry",
  "35": "Andaman & Nicobar Islands",
  "36": "Telangana",
  "37": "Andhra Pradesh",
  "38": "Ladakh",
  "97": "Other Territory",
};

export const INDIAN_PHONE_REGEX = /^[6-9]\d{9}$/;
export const INDIAN_GSTIN_REGEX =
  /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return digits.slice(1);
  }
  return digits;
}

export function isValidIndianPhone(raw: string): boolean {
  return INDIAN_PHONE_REGEX.test(normalizeIndianPhone(raw));
}

export function normalizeGstin(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isValidGstin(raw: string): boolean {
  return INDIAN_GSTIN_REGEX.test(normalizeGstin(raw));
}

export function getGstinStateHint(raw: string): string | null {
  const clean = normalizeGstin(raw);
  if (clean.length < 2) return null;
  const code = clean.slice(0, 2);
  return GSTIN_STATE_CODES[code] ?? null;
}

export interface ProformaRequestLine {
  slug?: string;
  cultivarId?: number;
  quantity: number;
  preferredBatchCode?: string;
}

export interface ProformaSubmissionInput {
  buyerType: BuyerType;
  organizationName: string;
  contactName: string;
  phone: string;
  gstin?: string;
  isGstRegistered?: boolean;
  deliveryState: string;
  deliveryDistrict: string;
  targetDispatchWindow: string;
  transportMode: TransportMode;
  items: ProformaRequestLine[];
}

export interface CanonicalProformaLine {
  cultivarId: number;
  slug: string;
  name: string;
  category: CultivarCategory;
  polybagSize: PolybagSize;
  hsnCode: string;
  moq: number;
  quantity: number;
  unitLabel: string;
  tierLabel: string;
  unitPriceInr: number;
  gstRatePct: number;
  gstInr: number;
  subtotalInr: number;
  lineTotalInr: number;
  savingsVsBaseInr: number;
  batchCode: string;
  batchReadyDate: string;
  hardeningDays: number;
  polyhouseBlock: string;
}

export interface ProformaQuoteRecord {
  quoteNumber: string;
  issuedAtIso: string;
  validUntilIso: string;
  buyerType: BuyerType;
  organizationName: string;
  contactName: string;
  phone: string;
  gstin: string | null;
  deliveryState: string;
  deliveryDistrict: string;
  targetDispatchWindow: string;
  transportMode: TransportMode;
  items: CanonicalProformaLine[];
  totalUnits: number;
  subtotalInr: number;
  gstInr: number;
  totalInr: number;
  totalSavingsInr: number;
  truckload: TruckloadResult;
  recommendedTruck: string;
  truckUtilizationPct: number;
}

const DISPATCH_WHATSAPP_NUMBER = "919800000000";

export function buildWhatsAppQuoteUrl(
  quote: ProformaQuoteRecord,
  lang: "hi" | "en" = "en"
): string {
  const itemSummary = quote.items
    .map(
      (item, idx) =>
        `${idx + 1}. ${item.name} — ${item.quantity.toLocaleString("en-IN")} ${item.unitLabel}s @ ₹${item.unitPriceInr}`
    )
    .join("\n");

  const locationLabel =
    quote.deliveryState && quote.deliveryState !== "India / Direct"
      ? `${quote.deliveryDistrict}, ${quote.deliveryState}`
      : quote.deliveryDistrict;

  const message =
    lang === "hi"
      ? [
          `*किसान कोटेशन पर्ची (पौधा बुकिंग)*`,
          `पर्ची नं.: *${quote.quoteNumber}*`,
          `नाम: ${quote.contactName} (+91 ${quote.phone})`,
          quote.organizationName !== quote.contactName
            ? `फर्म / FPO: ${quote.organizationName}`
            : null,
          quote.gstin ? `GSTIN: ${quote.gstin}` : null,
          `गाँव / ज़िला: ${locationLabel}`,
          ``,
          `*चुने हुए पौधे / बीज:*`,
          itemSummary,
          ``,
          `कुल संख्या: ${quote.totalUnits.toLocaleString("en-IN")}`,
          `अनुमानित कुल राशि: ₹${quote.totalInr.toLocaleString("en-IN")} (0% कृषि GST)`,
          ``,
          `कृपया गाड़ी भाड़ा व पक्की बुकिंग की जानकारी भेजें।`,
        ]
          .filter((line): line is string => line !== null)
          .join("\n")
      : [
          `*FARM PLANT QUOTATION SLIP*`,
          `Quote #: *${quote.quoteNumber}*`,
          `Name: ${quote.contactName} | +91 ${quote.phone}`,
          quote.organizationName !== quote.contactName
            ? `Firm / FPO: ${quote.organizationName} (${BUYER_TYPE_LABELS[quote.buyerType]})`
            : null,
          quote.gstin ? `GSTIN: ${quote.gstin}` : null,
          `Village / District: ${locationLabel}`,
          `Dispatch: ${quote.targetDispatchWindow} (${TRANSPORT_MODE_LABELS[quote.transportMode]})`,
          ``,
          `*Line Items:*`,
          itemSummary,
          ``,
          `Total Units: ${quote.totalUnits.toLocaleString("en-IN")}`,
          `Total Quote Value: ₹${quote.totalInr.toLocaleString("en-IN")}`,
          `Delivery: ${quote.truckload.recommendationReason}`,
          ``,
          `Please confirm delivery schedule & bank booking details.`,
        ]
          .filter((line): line is string => line !== null)
          .join("\n");

  const rawEnv =
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ??
    process.env.NEXT_PUBLIC_DISPATCH_WHATSAPP ??
    "";
  const configured = rawEnv.replace(/\D/g, "");
  const dispatchNumber =
    configured.length >= 10 ? configured : DISPATCH_WHATSAPP_NUMBER;
  return `https://wa.me/${dispatchNumber}?text=${encodeURIComponent(message)}`;
}
