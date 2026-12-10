import type { AcreageInput, AcreageResult } from "./types";

export const SQ_FT_PER_ACRE = 43_560;
export const DEFAULT_BUFFER_RATE = 0.05;

export interface OrchardSpacingPreset {
  id: string;
  label: string;
  crop: string;
  rowSpacingFt: number;
  plantSpacingFt: number;
}

export const ORCHARD_SPACING_PRESETS: readonly OrchardSpacingPreset[] = [
  {
    id: "mango-uhd",
    label: "Ultra-High Density Mango (10 × 5 ft)",
    crop: "Mango (Kesar / Alphonso)",
    rowSpacingFt: 10,
    plantSpacingFt: 5,
  },
  {
    id: "mango-hd",
    label: "High-Density Mango (15 × 10 ft)",
    crop: "Mango",
    rowSpacingFt: 15,
    plantSpacingFt: 10,
  },
  {
    id: "guava-hd",
    label: "Meadow / High-Density Guava (10 × 10 ft)",
    crop: "Taiwan Pink Guava",
    rowSpacingFt: 10,
    plantSpacingFt: 10,
  },
  {
    id: "pomegranate",
    label: "Commercial Pomegranate (12 × 10 ft)",
    crop: "Bhagwa Pomegranate",
    rowSpacingFt: 12,
    plantSpacingFt: 10,
  },
  {
    id: "citrus",
    label: "Nagpur Mandarin / Kinnow (15 × 15 ft)",
    crop: "Citrus",
    rowSpacingFt: 15,
    plantSpacingFt: 15,
  },
  {
    id: "banana-g9",
    label: "Tissue Culture Banana G9 (6 × 5 ft)",
    crop: "Grand Naine Banana",
    rowSpacingFt: 6,
    plantSpacingFt: 5,
  },
  {
    id: "veg-ridge",
    label: "Open-Field Tomato / Chilli (3 × 1.5 ft)",
    crop: "Vegetable Plugs",
    rowSpacingFt: 3,
    plantSpacingFt: 1.5,
  },
];

/**
 * Computes commercial sapling requirements from orchard acreage and spacing,
 * including the standard 5% field casualty / gap-filling buffer.
 */
export function calculateRequiredSaplings(input: AcreageInput): AcreageResult {
  const {
    acres,
    rowSpacingFt,
    plantSpacingFt,
    bufferRate = DEFAULT_BUFFER_RATE,
    cavitiesPerTray,
  } = input;

  if (!Number.isFinite(acres) || acres <= 0) {
    throw new RangeError("Acreage must be a positive finite number.");
  }
  if (!Number.isFinite(rowSpacingFt) || rowSpacingFt <= 0) {
    throw new RangeError("Row spacing (ft) must be a positive finite number.");
  }
  if (!Number.isFinite(plantSpacingFt) || plantSpacingFt <= 0) {
    throw new RangeError("Plant spacing (ft) must be a positive finite number.");
  }
  if (!Number.isFinite(bufferRate) || bufferRate < 0 || bufferRate > 0.5) {
    throw new RangeError("Buffer rate must be between 0 and 0.5.");
  }

  const areaSqFt = acres * SQ_FT_PER_ACRE;
  const sqFtPerPlant = rowSpacingFt * plantSpacingFt;
  const plantsPerAcre = Math.round(SQ_FT_PER_ACRE / sqFtPerPlant);
  const baseSaplings = Math.ceil(areaSqFt / sqFtPerPlant);
  const bufferSaplings = Math.ceil(baseSaplings * bufferRate);
  const totalRequiredSaplings = baseSaplings + bufferSaplings;

  const recommendedTrays =
    cavitiesPerTray && cavitiesPerTray > 0
      ? Math.ceil(totalRequiredSaplings / cavitiesPerTray)
      : undefined;

  return {
    acres,
    areaSqFt: Math.round(areaSqFt),
    rowSpacingFt,
    plantSpacingFt,
    plantsPerAcre,
    baseSaplings,
    bufferRate,
    bufferSaplings,
    totalRequiredSaplings,
    recommendedTrays,
  };
}
