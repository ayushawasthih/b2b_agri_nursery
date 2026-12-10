import type {
  PolybagSize,
  TruckLoadItem,
  TruckType,
  TruckUtilizationBreakdown,
  TruckloadResult,
} from "./types";

export const TRUCK_LABELS: Record<TruckType, string> = {
  "14ft-eicher": "14ft Eicher (Light Multi-Rack)",
  "22ft-multideck": "22ft Multi-Deck (3-Tier Nursery Carrier)",
};

/**
 * Commercial nursery dispatch capacities per single truckload by HDPE polybag
 * or wholesale pack format (calibrated for Indian bamboo/steel deck staging).
 */
export const TRUCK_CAPACITY_BY_POLYBAG: Record<
  TruckType,
  Record<PolybagSize, number>
> = {
  "14ft-eicher": {
    "5x7": 4_200,
    "6x8": 3_000,
    "8x10": 1_800,
    "10x12": 1_100,
    "12x14": 700,
    "tray-98": 450,
    "sack-25kg": 260,
  },
  "22ft-multideck": {
    "5x7": 10_500,
    "6x8": 7_500,
    "8x10": 4_500,
    "10x12": 2_800,
    "12x14": 1_750,
    "tray-98": 1_100,
    "sack-25kg": 600,
  },
};

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function evaluateTruck(
  truckType: TruckType,
  items: readonly TruckLoadItem[]
): TruckUtilizationBreakdown {
  const capacities = TRUCK_CAPACITY_BY_POLYBAG[truckType];

  let totalRatio = 0;
  const itemShares = items
    .filter((item) => item.quantity > 0)
    .map((item) => {
      const singleTruckCapacity = capacities[item.polybagSize];
      const shareRatio = item.quantity / singleTruckCapacity;
      totalRatio += shareRatio;
      return {
        polybagSize: item.polybagSize,
        quantity: item.quantity,
        singleTruckCapacity,
        sharePct: round2(shareRatio * 100),
      };
    });

  const normalizedRatio = Math.round(totalRatio * 1e6) / 1e6;
  const utilizationPct = round2(normalizedRatio * 100);
  const trucksRequired = normalizedRatio > 0 ? Math.ceil(normalizedRatio) : 0;

  let lastTruckFillPct = 0;
  if (trucksRequired > 0) {
    const remainder = normalizedRatio - Math.floor(normalizedRatio);
    lastTruckFillPct =
      remainder === 0 ? 100 : round2(remainder * 100);
  }

  return {
    truckType,
    truckLabel: TRUCK_LABELS[truckType],
    utilizationPct,
    trucksRequired,
    lastTruckFillPct,
    isOverSingleTruck: utilizationPct > 100,
    itemShares,
  };
}

/**
 * Calculates truckload utilization % across 14ft Eicher and 22ft Multi-Deck
 * vehicles for single or mixed HDPE polybag / plug-tray / seed-sack loads.
 */
export function calculateTruckload(
  items: readonly TruckLoadItem[]
): TruckloadResult {
  const validItems = items.filter(
    (item) => Number.isFinite(item.quantity) && item.quantity > 0
  );
  const totalUnits = validItems.reduce((sum, item) => sum + item.quantity, 0);

  const eicher14ft = evaluateTruck("14ft-eicher", validItems);
  const multiDeck22ft = evaluateTruck("22ft-multideck", validItems);

  let recommendedTruck: TruckType = "14ft-eicher";
  let recommendationReason = "Add wholesale quantities to estimate freight.";

  if (totalUnits > 0) {
    if (eicher14ft.utilizationPct <= 100) {
      recommendedTruck = "14ft-eicher";
      recommendationReason = `Fits in a single 14ft Eicher (${eicher14ft.utilizationPct}% deck utilization).`;
    } else if (multiDeck22ft.utilizationPct <= 100) {
      recommendedTruck = "22ft-multideck";
      recommendationReason = `Exceeds 14ft Eicher (${eicher14ft.utilizationPct}%); consolidates into 1 × 22ft Multi-Deck (${multiDeck22ft.utilizationPct}% utilization).`;
    } else {
      recommendedTruck = "22ft-multideck";
      recommendationReason = `High-volume dispatch requires ${multiDeck22ft.trucksRequired} × 22ft Multi-Deck trucks (${multiDeck22ft.utilizationPct}% total load).`;
    }
  }

  return {
    totalUnits,
    eicher14ft,
    multiDeck22ft,
    recommendedTruck,
    recommendationReason,
  };
}
