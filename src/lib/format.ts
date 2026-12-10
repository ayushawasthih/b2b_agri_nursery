import type { CultivarCategory, PolybagSize, TruckloadResult } from "./calc/types";
import type { SeedBatchStatus } from "./seed-data";

export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-IN").format(value);
}

export const CATEGORY_LABELS: Record<CultivarCategory, string> = {
  graft: "Fruit Plants",
  "plug-tray": "Vegetable Seedlings",
  "bulk-seed": "Crop Seeds",
};

export const CATEGORY_SHORT_LABELS: Record<CultivarCategory, string> = {
  graft: "Fruit Plants",
  "plug-tray": "Vegetable Seedlings",
  "bulk-seed": "Crop Seeds",
};

export const UNIT_PLAIN_LABELS: Record<"sapling" | "tray" | "kg", string> = {
  sapling: "plant",
  tray: "tray",
  kg: "kg",
};

export const CULTIVAR_MATURITY_BADGES: Record<string, string> = {
  "kesar-mango-graft": "Fruits in 2 Years",
  "alphonso-ratnagiri-mango": "Fruits in 2.5 Years",
  "taiwan-pink-guava": "Fruits in 10 Months",
  "bhagwa-pomegranate": "Fruits in 14 Months",
  "nagpur-mandarin-budded": "Fruits in 2 Years",
  "grand-naine-banana-tc": "Harvest in 11 Months",
  "arka-rakshak-tomato-plug": "Ready to Plant in 25 Days",
  "teja-guntur-chilli-plug": "Ready to Plant in 28 Days",
  "grafted-watermelon-plug": "Harvest in 70 Days",
  "bhima-super-onion-seed": "Harvest in 105 Days",
  "pkm1-moringa-drumstick-seed": "Pods in 6 Months",
  "sunhemp-green-manure-seed": "Ready in 45 Days",
};

export function getMaturityBadge(slug: string): string {
  return CULTIVAR_MATURITY_BADGES[slug] ?? "Field-Ready Lot";
}

export function getCultivarDisplayImage(imagePath: string): string {
  if (
    imagePath.startsWith("/images/cultivars/") &&
    imagePath.endsWith(".svg")
  ) {
    return imagePath.replace(/\.svg$/, ".webp");
  }
  return imagePath;
}

export function getPlainTruckDeliveryText(truckload: TruckloadResult): string {
  if (truckload.totalUnits <= 0) {
    return "Safe Nursery Truck Delivery • Add plants to check truck space";
  }
  const activeTruck =
    truckload.recommendedTruck === "14ft-eicher"
      ? truckload.eicher14ft
      : truckload.multiDeck22ft;

  if (activeTruck.trucksRequired <= 1) {
    return `Safe Nursery Truck Delivery • ~${Math.round(activeTruck.utilizationPct)}% of 1 Truck`;
  }
  return `Safe Nursery Truck Delivery • ${activeTruck.trucksRequired} Trucks (~${Math.round(activeTruck.lastTruckFillPct)}% last truck)`;
}

export function getFarmPhoneDigits(): string {
  const rawEnv =
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ??
    process.env.NEXT_PUBLIC_DISPATCH_WHATSAPP ??
    "";
  const configured = rawEnv.replace(/\D/g, "");
  return configured.length >= 10 ? configured : "919800000000";
}

export function getFarmTelHref(): string {
  const digits = getFarmPhoneDigits();
  return `tel:+${digits}`;
}

export function getFarmPhoneFormatted(): string {
  const digits = getFarmPhoneDigits();
  if (digits.length === 12 && digits.startsWith("91")) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  return `+${digits}`;
}

export function getWhatsAppVideoTourUrl(lang: "hi" | "en" = "hi"): string {
  const dispatchNumber = getFarmPhoneDigits();
  const text =
    lang === "hi"
      ? "नमस्ते! ऑर्डर देने से पहले कृपया WhatsApp वीडियो कॉल पर अपनी नर्सरी के कलमी फल के पौधे और सब्ज़ी की पौध लाइव दिखाएं।"
      : "Namaste! Please share a Live WhatsApp Video Call tour of your fruit plants and vegetable seedlings before I book.";
  return `https://wa.me/${dispatchNumber}?text=${encodeURIComponent(text)}`;
}

export const POLYBAG_SPEC_LABELS: Record<PolybagSize, string> = {
  "5x7": '5×7" UV-HDPE Polybag',
  "6x8": '6×8" UV-HDPE Polybag',
  "8x10": '8×10" Heavy HDPE Polybag',
  "10x12": '10×12" Orchard HDPE Bag',
  "12x14": '12×14" Specimen Bag',
  "tray-98": "98-Cavity Pro-Tray",
  "sack-25kg": "25 kg Moisture-Barrier Sack",
};

export const BATCH_STATUS_META: Record<
  SeedBatchStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  ready: {
    label: "Ready Now",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dotClass: "bg-emerald-600",
  },
  hardening: {
    label: "Sun-Hardening",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    dotClass: "bg-amber-500",
  },
  propagating: {
    label: "Growing in Nursery",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    dotClass: "bg-slate-500",
  },
  exhausted: {
    label: "Booked Out",
    badgeClass: "bg-stone-100 text-stone-500 border-stone-200",
    dotClass: "bg-stone-400",
  },
};
