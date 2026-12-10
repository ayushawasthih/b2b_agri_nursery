import type {
  NextPriceTierHint,
  PriceSlabInput,
  SlabPricingInput,
  SlabPricingResult,
} from "./types";

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Enforces wholesale MOQ and resolves the applicable tiered slab unit price.
 */
export function calculateSlabPricing(
  input: SlabPricingInput
): SlabPricingResult {
  const { quantity, moq, slabs, basePriceInr, gstRatePct = 0 } = input;

  if (!Number.isFinite(quantity) || !Number.isInteger(quantity) || quantity <= 0) {
    return {
      ok: false,
      reason: "INVALID_QUANTITY",
      quantity,
      moq,
      shortfall: moq,
      message: "Enter a whole positive wholesale quantity.",
    };
  }

  if (quantity < moq) {
    const shortfall = moq - quantity;
    return {
      ok: false,
      reason: "BELOW_MOQ",
      quantity,
      moq,
      shortfall,
      message: `Minimum order quantity is ${moq.toLocaleString("en-IN")} units (add ${shortfall.toLocaleString("en-IN")} more).`,
    };
  }

  const sortedSlabs = [...slabs].sort((a, b) => a.minQty - b.minQty);

  const matchedIndex = sortedSlabs.findIndex(
    (slab) =>
      quantity >= slab.minQty &&
      (slab.maxQty === null || quantity <= slab.maxQty)
  );

  const matchedSlab = matchedIndex >= 0 ? sortedSlabs[matchedIndex] : undefined;

  if (!matchedSlab) {
    return {
      ok: false,
      reason: "NO_MATCHING_SLAB",
      quantity,
      moq,
      shortfall: 0,
      message: "No wholesale pricing tier covers the requested quantity.",
    };
  }

  const unitPriceInr = roundCurrency(matchedSlab.unitPriceInr);
  const subtotalInr = roundCurrency(quantity * unitPriceInr);
  const gstInr = roundCurrency(subtotalInr * (gstRatePct / 100));
  const totalInr = roundCurrency(subtotalInr + gstInr);

  const firstSlabPrice = sortedSlabs[0]?.unitPriceInr ?? unitPriceInr;
  const referenceUnitPrice = basePriceInr ?? firstSlabPrice;
  const referenceSubtotal = roundCurrency(quantity * referenceUnitPrice);
  const savingsVsBaseInr = Math.max(
    0,
    roundCurrency(referenceSubtotal - subtotalInr)
  );
  const savingsPct =
    referenceSubtotal > 0
      ? roundCurrency((savingsVsBaseInr / referenceSubtotal) * 100)
      : 0;

  const upcomingSlab = sortedSlabs[matchedIndex + 1];
  const nextTier: NextPriceTierHint | null = upcomingSlab
    ? {
        minQty: upcomingSlab.minQty,
        unitPriceInr: roundCurrency(upcomingSlab.unitPriceInr),
        tierLabel: upcomingSlab.tierLabel,
        unitsToUnlock: Math.max(0, upcomingSlab.minQty - quantity),
      }
    : null;

  return {
    ok: true,
    quantity,
    moq,
    tierLabel: matchedSlab.tierLabel,
    unitPriceInr,
    subtotalInr,
    gstRatePct,
    gstInr,
    totalInr,
    savingsVsBaseInr,
    savingsPct,
    nextTier,
  };
}
