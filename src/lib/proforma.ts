import { calculateSlabPricing, calculateTruckload } from "./calc";
import type { TruckLoadItem } from "./calc/types";
import { getCatalogCultivars } from "./catalog";
import type { CatalogCultivar } from "./catalog-types";
import {
  BUYER_TYPES,
  DISPATCH_WINDOWS,
  TRANSPORT_MODES,
  type BuyerType,
  type CanonicalProformaLine,
  type ProformaQuoteRecord,
  type ProformaSubmissionInput,
  type TransportMode,
  isValidGstin,
  isValidIndianPhone,
  normalizeGstin,
  normalizeIndianPhone,
} from "./proforma-types";

export interface ProformaValidationFailure {
  ok: false;
  error: string;
  fieldErrors: Record<string, string>;
  lineErrors: Record<string, string>;
}

export interface ProformaValidationSuccess {
  ok: true;
  quote: ProformaQuoteRecord;
}

export type ProformaEvaluationResult =
  | ProformaValidationSuccess
  | ProformaValidationFailure;

function fnv1aHash32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function generateQuoteNumber(
  phone: string,
  items: readonly CanonicalProformaLine[],
  issuedDate = new Date()
): string {
  const y = issuedDate.getUTCFullYear();
  const m = String(issuedDate.getUTCMonth() + 1).padStart(2, "0");
  const d = String(issuedDate.getUTCDate()).padStart(2, "0");
  const dateStamp = `${y}${m}${d}`;

  const signature = [
    phone,
    dateStamp,
    ...items
      .map((i) => `${i.slug}:${i.quantity}:${i.batchCode}`)
      .sort(),
  ].join("|");

  const code = (fnv1aHash32(signature) % 0xffff)
    .toString(16)
    .toUpperCase()
    .padStart(4, "0");

  return `HTN-PI-${dateStamp}-${code}`;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export async function evaluateAndBuildProformaQuote(
  rawInput: unknown
): Promise<ProformaEvaluationResult> {
  if (!rawInput || typeof rawInput !== "object" || Array.isArray(rawInput)) {
    return {
      ok: false,
      error: "Invalid JSON payload.",
      fieldErrors: {},
      lineErrors: {},
    };
  }

  const input = rawInput as Partial<ProformaSubmissionInput>;
  const fieldErrors: Record<string, string> = {};
  const lineErrors: Record<string, string> = {};

  const rawBuyerType =
    typeof input.buyerType === "string" ? input.buyerType.trim() : "";
  const buyerType: BuyerType =
    rawBuyerType === ""
      ? "orchardist"
      : BUYER_TYPES.includes(rawBuyerType as BuyerType)
        ? (rawBuyerType as BuyerType)
        : ("invalid" as BuyerType);
  if (!BUYER_TYPES.includes(buyerType)) {
    fieldErrors.buyerType = "Select a valid buyer category.";
  }

  const contactName =
    typeof input.contactName === "string" ? input.contactName.trim() : "";
  if (contactName.length < 2 || contactName.length > 120) {
    fieldErrors.contactName = "Enter your full name.";
  }

  const rawOrganizationName =
    typeof input.organizationName === "string"
      ? input.organizationName.trim()
      : "";
  const organizationName = (rawOrganizationName || contactName).slice(0, 180);
  if (organizationName.length < 2 || organizationName.length > 180) {
    fieldErrors.organizationName =
      "Enter your full name or farm / FPO name (2–180 chars).";
  }

  const rawPhone = typeof input.phone === "string" ? input.phone : "";
  const phone = normalizeIndianPhone(rawPhone);
  if (!isValidIndianPhone(rawPhone)) {
    fieldErrors.phone =
      "Enter a valid 10-digit Indian mobile number (starting with 6–9).";
  }

  const rawGstin = typeof input.gstin === "string" ? input.gstin.trim() : "";
  const normalizedGstin = rawGstin ? normalizeGstin(rawGstin) : null;
  const requiresGstin =
    Boolean(input.isGstRegistered) &&
    (buyerType === "fpo" ||
      buyerType === "sub-nursery" ||
      buyerType === "tender");

  if (requiresGstin && !normalizedGstin) {
    fieldErrors.gstin =
      "GSTIN is required when marked as GST-registered FPO / Sub-Nursery / Tender.";
  } else if (normalizedGstin && !isValidGstin(normalizedGstin)) {
    fieldErrors.gstin =
      "Invalid 15-character Indian GSTIN format (e.g., 27AABCU9603R1ZM).";
  }

  const rawDeliveryState =
    typeof input.deliveryState === "string" ? input.deliveryState.trim() : "";
  const deliveryState = (rawDeliveryState || "India / Direct").slice(0, 80);
  if (deliveryState.length < 2 || deliveryState.length > 80) {
    fieldErrors.deliveryState = "Select a delivery state.";
  }

  const deliveryDistrict =
    typeof input.deliveryDistrict === "string"
      ? input.deliveryDistrict.trim()
      : "";
  if (deliveryDistrict.length < 2 || deliveryDistrict.length > 80) {
    fieldErrors.deliveryDistrict =
      "Enter your village, taluka, or district (2–80 chars).";
  }

  const targetDispatchWindow =
    typeof input.targetDispatchWindow === "string" &&
    input.targetDispatchWindow.trim().length > 0
      ? input.targetDispatchWindow.trim()
      : DISPATCH_WINDOWS[0];

  const transportMode =
    input.transportMode &&
    TRANSPORT_MODES.includes(input.transportMode as TransportMode)
      ? (input.transportMode as TransportMode)
      : "nursery-multideck";

  const rawItems = Array.isArray(input.items) ? input.items : [];
  if (rawItems.length === 0) {
    fieldErrors.items = "Include at least one MOQ-compliant wholesale SKU.";
  } else if (rawItems.length > 50) {
    fieldErrors.items = "Maximum 50 line items allowed per proforma inquiry.";
  }

  const catalog = await getCatalogCultivars();
  const bySlug = new Map<string, CatalogCultivar>(
    catalog.map((c) => [c.slug, c])
  );
  const byId = new Map<number, CatalogCultivar>(catalog.map((c) => [c.id, c]));

  const canonicalLines: CanonicalProformaLine[] = [];
  const truckItems: TruckLoadItem[] = [];
  const seenSlugs = new Set<string>();

  for (const rawLine of rawItems) {
    if (!rawLine || typeof rawLine !== "object") {
      lineErrors["_invalid"] = "Malformed BOQ line item.";
      continue;
    }

    const cultivar =
      (typeof rawLine.slug === "string" ? bySlug.get(rawLine.slug) : undefined) ??
      (typeof rawLine.cultivarId === "number"
        ? byId.get(rawLine.cultivarId)
        : undefined);

    if (!cultivar) {
      const key = String(rawLine.slug ?? rawLine.cultivarId ?? "unknown");
      lineErrors[key] = `Unknown or inactive cultivar (${key}).`;
      continue;
    }

    if (seenSlugs.has(cultivar.slug)) {
      lineErrors[cultivar.slug] =
        `Duplicate line item for ${cultivar.name}. Combine quantities into one row.`;
      continue;
    }
    seenSlugs.add(cultivar.slug);

    const qty = Number(rawLine.quantity);
    const pricing = calculateSlabPricing({
      quantity: qty,
      moq: cultivar.moq,
      slabs: cultivar.priceSlabs,
      basePriceInr: cultivar.basePriceInr,
      gstRatePct: cultivar.gstRate,
    });

    if (!pricing.ok) {
      lineErrors[cultivar.slug] = `${cultivar.name}: ${pricing.message}`;
      continue;
    }

    const chosenBatch =
      cultivar.batches.find(
        (b) => b.batchCode === rawLine.preferredBatchCode
      ) ??
      cultivar.batches.find((b) => b.status === "ready") ??
      cultivar.batches[0];

    canonicalLines.push({
      cultivarId: cultivar.id,
      slug: cultivar.slug,
      name: cultivar.name,
      category: cultivar.category,
      polybagSize: cultivar.polybagSize,
      hsnCode: cultivar.hsnCode,
      moq: cultivar.moq,
      quantity: pricing.quantity,
      unitLabel: cultivar.unitLabel,
      tierLabel: pricing.tierLabel,
      unitPriceInr: pricing.unitPriceInr,
      gstRatePct: pricing.gstRatePct,
      gstInr: pricing.gstInr,
      subtotalInr: pricing.subtotalInr,
      lineTotalInr: pricing.totalInr,
      savingsVsBaseInr: pricing.savingsVsBaseInr,
      batchCode: chosenBatch?.batchCode ?? "ON-DEMAND",
      batchReadyDate: chosenBatch?.readyDate ?? "TBD",
      hardeningDays: chosenBatch?.hardeningDays ?? 30,
      polyhouseBlock: chosenBatch?.polyhouseBlock ?? "Main Nursery Block",
    });

    truckItems.push({
      polybagSize: cultivar.polybagSize,
      quantity: pricing.quantity,
      label: cultivar.name,
    });
  }

  if (
    Object.keys(fieldErrors).length > 0 ||
    Object.keys(lineErrors).length > 0
  ) {
    return {
      ok: false,
      error:
        "Proforma validation failed. Review highlighted buyer fields and MOQ line requirements.",
      fieldErrors,
      lineErrors,
    };
  }

  const totalUnits = canonicalLines.reduce((sum, l) => sum + l.quantity, 0);
  const subtotalInr = round2(
    canonicalLines.reduce((sum, l) => sum + l.subtotalInr, 0)
  );
  const gstInr = round2(canonicalLines.reduce((sum, l) => sum + l.gstInr, 0));
  const totalInr = round2(subtotalInr + gstInr);
  const totalSavingsInr = round2(
    canonicalLines.reduce((sum, l) => sum + l.savingsVsBaseInr, 0)
  );

  const truckload = calculateTruckload(truckItems);
  const recommendedBreakdown =
    truckload.recommendedTruck === "14ft-eicher"
      ? truckload.eicher14ft
      : truckload.multiDeck22ft;

  const issuedAt = new Date();
  const validUntil = new Date(issuedAt.getTime() + 7 * 24 * 60 * 60 * 1000);
  const quoteNumber = generateQuoteNumber(phone, canonicalLines, issuedAt);

  return {
    ok: true,
    quote: {
      quoteNumber,
      issuedAtIso: issuedAt.toISOString(),
      validUntilIso: validUntil.toISOString(),
      buyerType: buyerType as BuyerType,
      organizationName,
      contactName,
      phone,
      gstin: normalizedGstin,
      deliveryState,
      deliveryDistrict,
      targetDispatchWindow,
      transportMode,
      items: canonicalLines,
      totalUnits,
      subtotalInr,
      gstInr,
      totalInr,
      totalSavingsInr,
      truckload,
      recommendedTruck:
        transportMode === "ex-nursery-pickup"
          ? `Ex-Nursery Pickup (Est. ${recommendedBreakdown.truckLabel})`
          : `${recommendedBreakdown.trucksRequired} × ${recommendedBreakdown.truckLabel}`,
      truckUtilizationPct: recommendedBreakdown.utilizationPct,
    },
  };
}
