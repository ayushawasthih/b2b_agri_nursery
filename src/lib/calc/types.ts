export type CultivarCategory = "graft" | "plug-tray" | "bulk-seed";

export type PolybagSize =
  | "5x7"
  | "6x8"
  | "8x10"
  | "10x12"
  | "12x14"
  | "tray-98"
  | "sack-25kg";

export type TruckType = "14ft-eicher" | "22ft-multideck";

export interface PriceSlabInput {
  minQty: number;
  maxQty: number | null;
  unitPriceInr: number;
  tierLabel: string;
}

export interface AcreageInput {
  acres: number;
  rowSpacingFt: number;
  plantSpacingFt: number;
  bufferRate?: number;
  cavitiesPerTray?: number;
}

export interface AcreageResult {
  acres: number;
  areaSqFt: number;
  rowSpacingFt: number;
  plantSpacingFt: number;
  plantsPerAcre: number;
  baseSaplings: number;
  bufferRate: number;
  bufferSaplings: number;
  totalRequiredSaplings: number;
  recommendedTrays?: number;
}

export interface SlabPricingInput {
  quantity: number;
  moq: number;
  slabs: readonly PriceSlabInput[];
  basePriceInr?: number;
  gstRatePct?: number;
}

export interface NextPriceTierHint {
  minQty: number;
  unitPriceInr: number;
  tierLabel: string;
  unitsToUnlock: number;
}

export type SlabPricingResult =
  | {
      ok: true;
      quantity: number;
      moq: number;
      tierLabel: string;
      unitPriceInr: number;
      subtotalInr: number;
      gstRatePct: number;
      gstInr: number;
      totalInr: number;
      savingsVsBaseInr: number;
      savingsPct: number;
      nextTier: NextPriceTierHint | null;
    }
  | {
      ok: false;
      reason: "INVALID_QUANTITY" | "BELOW_MOQ" | "NO_MATCHING_SLAB";
      quantity: number;
      moq: number;
      shortfall: number;
      message: string;
    };

export interface TruckLoadItem {
  polybagSize: PolybagSize;
  quantity: number;
  label?: string;
}

export interface TruckUtilizationBreakdown {
  truckType: TruckType;
  truckLabel: string;
  utilizationPct: number;
  trucksRequired: number;
  lastTruckFillPct: number;
  isOverSingleTruck: boolean;
  itemShares: Array<{
    polybagSize: PolybagSize;
    quantity: number;
    singleTruckCapacity: number;
    sharePct: number;
  }>;
}

export interface TruckloadResult {
  totalUnits: number;
  eicher14ft: TruckUtilizationBreakdown;
  multiDeck22ft: TruckUtilizationBreakdown;
  recommendedTruck: TruckType;
  recommendationReason: string;
}
