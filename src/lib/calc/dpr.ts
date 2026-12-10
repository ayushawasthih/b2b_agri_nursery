import { calculateRequiredSaplings } from "./acreage";
import { calculateSlabPricing } from "./pricing";
import type { PriceSlabInput } from "./types";

export interface DprEstimatorInput {
  acres: number;
  rowSpacingFt: number;
  plantSpacingFt: number;
  moq: number;
  slabs: readonly PriceSlabInput[];
  basePriceInr: number;
  pitPrepCostPerPlantInr: number;
  fymBasalPerPlantInr: number;
  dripAndStakingPerAcreInr: number;
  annualMaintenancePerAcreInr: number;
  subsidyEligiblePct: number;
  matureYieldKgPerAcre: number;
  farmgatePricePerKgInr: number;
}

export interface DprYearProjection {
  year: number;
  phaseLabel: string;
  saplingCostInr: number;
  fieldPrepAndInputInr: number;
  dripAndSupportInr: number;
  maintenanceInr: number;
  totalOutflowInr: number;
  projectedYieldKg: number;
  projectedGrossRevenueInr: number;
  netCashflowInr: number;
}

export interface DprEstimatorResult {
  acres: number;
  baseSaplings: number;
  bufferSaplings: number;
  totalRequiredSaplings: number;
  orderQuantitySnappedToMoq: number;
  wasSnappedToMoq: boolean;
  saplingUnitPriceInr: number;
  saplingTierLabel: string;
  saplingSubtotalInr: number;
  year1TotalCapexInr: number;
  fiveYearTotalOutflowInr: number;
  estimatedSubsidyBenefitInr: number;
  netProjectCostAfterSubsidyInr: number;
  fiveYearGrossRevenueInr: number;
  fiveYearNetReturnInr: number;
  yearlySchedule: DprYearProjection[];
}

const YEAR_PHASES: ReadonlyArray<{
  year: number;
  phaseLabel: string;
  yieldRatio: number;
  maintenanceMultiplier: number;
}> = [
  {
    year: 1,
    phaseLabel: "Planting, Pit Prep & Drip Installation",
    yieldRatio: 0,
    maintenanceMultiplier: 0.6,
  },
  {
    year: 2,
    phaseLabel: "Canopy Training & Gap-Fill Management",
    yieldRatio: 0,
    maintenanceMultiplier: 0.85,
  },
  {
    year: 3,
    phaseLabel: "Initial Trial Bearing (30% Peak Yield)",
    yieldRatio: 0.3,
    maintenanceMultiplier: 1.0,
  },
  {
    year: 4,
    phaseLabel: "Commercial Stabilization (65% Peak Yield)",
    yieldRatio: 0.65,
    maintenanceMultiplier: 1.1,
  },
  {
    year: 5,
    phaseLabel: "Full Commercial Bearing (100% Peak Yield)",
    yieldRatio: 1.0,
    maintenanceMultiplier: 1.2,
  },
];

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

/**
 * Pure client-side 5-year orchard DPR cost & yield schedule generator
 * for NABARD term loan and NHB/MIDH project applications.
 */
export function calculateDprProjection(
  input: DprEstimatorInput
): DprEstimatorResult {
  const stand = calculateRequiredSaplings({
    acres: input.acres,
    rowSpacingFt: input.rowSpacingFt,
    plantSpacingFt: input.plantSpacingFt,
  });

  const orderQuantitySnappedToMoq = Math.max(
    stand.totalRequiredSaplings,
    input.moq
  );
  const wasSnappedToMoq = stand.totalRequiredSaplings < input.moq;

  const pricing = calculateSlabPricing({
    quantity: orderQuantitySnappedToMoq,
    moq: input.moq,
    slabs: input.slabs,
    basePriceInr: input.basePriceInr,
    gstRatePct: 0,
  });

  const saplingUnitPriceInr = pricing.ok
    ? pricing.unitPriceInr
    : input.basePriceInr;
  const saplingTierLabel = pricing.ok ? pricing.tierLabel : "Base Rate";
  const saplingSubtotalInr = pricing.ok
    ? pricing.subtotalInr
    : round2(orderQuantitySnappedToMoq * input.basePriceInr);

  const year1FieldPrep = round2(
    stand.totalRequiredSaplings *
      (Math.max(0, input.pitPrepCostPerPlantInr) +
        Math.max(0, input.fymBasalPerPlantInr))
  );
  const year1Drip = round2(
    input.acres * Math.max(0, input.dripAndStakingPerAcreInr)
  );

  const yearlySchedule: DprYearProjection[] = YEAR_PHASES.map((meta) => {
    const saplingCostInr = meta.year === 1 ? saplingSubtotalInr : 0;
    const fieldPrepAndInputInr = meta.year === 1 ? year1FieldPrep : 0;
    const dripAndSupportInr = meta.year === 1 ? year1Drip : 0;
    const maintenanceInr = round2(
      input.acres *
        Math.max(0, input.annualMaintenancePerAcreInr) *
        meta.maintenanceMultiplier
    );
    const totalOutflowInr = round2(
      saplingCostInr +
        fieldPrepAndInputInr +
        dripAndSupportInr +
        maintenanceInr
    );
    const projectedYieldKg = Math.round(
      input.acres * Math.max(0, input.matureYieldKgPerAcre) * meta.yieldRatio
    );
    const projectedGrossRevenueInr = round2(
      projectedYieldKg * Math.max(0, input.farmgatePricePerKgInr)
    );
    const netCashflowInr = round2(projectedGrossRevenueInr - totalOutflowInr);

    return {
      year: meta.year,
      phaseLabel: meta.phaseLabel,
      saplingCostInr,
      fieldPrepAndInputInr,
      dripAndSupportInr,
      maintenanceInr,
      totalOutflowInr,
      projectedYieldKg,
      projectedGrossRevenueInr,
      netCashflowInr,
    };
  });

  const year1TotalCapexInr = yearlySchedule[0]?.totalOutflowInr ?? 0;
  const fiveYearTotalOutflowInr = round2(
    yearlySchedule.reduce((sum, y) => sum + y.totalOutflowInr, 0)
  );
  const fiveYearGrossRevenueInr = round2(
    yearlySchedule.reduce((sum, y) => sum + y.projectedGrossRevenueInr, 0)
  );

  const subsidyRate = Math.min(0.85, Math.max(0, input.subsidyEligiblePct / 100));
  const estimatedSubsidyBenefitInr = round2(year1TotalCapexInr * subsidyRate);
  const netProjectCostAfterSubsidyInr = round2(
    Math.max(0, year1TotalCapexInr - estimatedSubsidyBenefitInr)
  );
  const fiveYearNetReturnInr = round2(
    fiveYearGrossRevenueInr - fiveYearTotalOutflowInr
  );

  return {
    acres: input.acres,
    baseSaplings: stand.baseSaplings,
    bufferSaplings: stand.bufferSaplings,
    totalRequiredSaplings: stand.totalRequiredSaplings,
    orderQuantitySnappedToMoq,
    wasSnappedToMoq,
    saplingUnitPriceInr,
    saplingTierLabel,
    saplingSubtotalInr,
    year1TotalCapexInr,
    fiveYearTotalOutflowInr,
    estimatedSubsidyBenefitInr,
    netProjectCostAfterSubsidyInr,
    fiveYearGrossRevenueInr,
    fiveYearNetReturnInr,
    yearlySchedule,
  };
}
