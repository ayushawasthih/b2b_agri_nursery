import type { CultivarCategory, PolybagSize } from "./calc/types";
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
  graft: "Mother-Block Grafted Saplings",
  "plug-tray": "98-Cavity Plug Trays",
  "bulk-seed": "Bulk Crop Seeds",
};

export const CATEGORY_SHORT_LABELS: Record<CultivarCategory, string> = {
  graft: "Grafted Saplings",
  "plug-tray": "Plug Trays",
  "bulk-seed": "Bulk Seeds",
};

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
    label: "Ready for Dispatch",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dotClass: "bg-emerald-600",
  },
  hardening: {
    label: "Shade-Net Hardening",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    dotClass: "bg-amber-500",
  },
  propagating: {
    label: "Mist / Propagating",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    dotClass: "bg-slate-500",
  },
  exhausted: {
    label: "Booked Out",
    badgeClass: "bg-stone-100 text-stone-500 border-stone-200",
    dotClass: "bg-stone-400",
  },
};
