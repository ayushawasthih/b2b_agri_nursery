import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { db, distributorLeads, isDatabaseConfigured } from "@/db";
import { getCatalogCultivars } from "@/lib/catalog";
import type { CultivarCategory, PolybagSize } from "@/lib/calc/types";
import {
  isValidGstin,
  isValidIndianPhone,
  normalizeGstin,
  normalizeIndianPhone,
} from "@/lib/proforma-types";
import {
  NO_STORE_HEADERS,
  checkIpRateLimit,
  readBoundedJsonBody,
} from "@/lib/rate-limit";

const REG_TYPES = ["gstin", "nursery-reg", "fpo-cin"] as const;
type RegType = (typeof REG_TYPES)[number];

export interface DistributorContractRow {
  slug: string;
  name: string;
  category: CultivarCategory;
  polybagSize: PolybagSize;
  unitLabel: "sapling" | "tray" | "kg";
  spotMoq: number;
  spotMoqPriceInr: number;
  contractMinQty: number;
  contractPriceInr: number;
  marginVsSpotPct: number;
  leadTimeWindow: string;
}

interface DistributorAccessBody {
  organizationName?: unknown;
  contactName?: unknown;
  phone?: unknown;
  regType?: unknown;
  regNumber?: unknown;
  seasonalVolumeUnits?: unknown;
  accessPin?: unknown;
}

function sha256(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

function roundHalfInr(value: number): number {
  return Math.round(value * 2) / 2;
}

function contractSpecForCategory(category: CultivarCategory): {
  minQty: number;
  discountRate: number;
  leadTimeWindow: string;
} {
  switch (category) {
    case "graft":
      return {
        minQty: 10_000,
        discountRate: 0.14,
        leadTimeWindow: "4–6 Months (Mother-Block Grafting & Hardening)",
      };
    case "plug-tray":
      return {
        minQty: 500,
        discountRate: 0.12,
        leadTimeWindow: "60–90 Days (Pro-Tray Sowing & Healing)",
      };
    case "bulk-seed":
      return {
        minQty: 500,
        discountRate: 0.12,
        leadTimeWindow: "30–45 Days (Foundation Lot Allocation)",
      };
  }
}

export async function POST(request: Request) {
  if (
    process.env.NODE_ENV === "production" &&
    !process.env.DISTRIBUTOR_ACCESS_PIN?.trim()
  ) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Distributor portal is unavailable: DISTRIBUTOR_ACCESS_PIN is not configured on the server.",
      },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }

  const rate = checkIpRateLimit("distributor-access", request, {
    maxRequests: 10,
    windowMs: 10 * 60 * 1000,
    maxEntries: 1_000,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: "Rate limit exceeded. Try again after a few minutes.",
      },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "Retry-After": String(rate.retryAfterSeconds),
        },
      }
    );
  }

  const bodyResult = await readBoundedJsonBody(request, 32_768);
  if (!bodyResult.ok) {
    return NextResponse.json(
      { ok: false, error: bodyResult.error },
      { status: bodyResult.status, headers: NO_STORE_HEADERS }
    );
  }

  if (
    !bodyResult.data ||
    typeof bodyResult.data !== "object" ||
    Array.isArray(bodyResult.data)
  ) {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const body = bodyResult.data as DistributorAccessBody;
  const fieldErrors: Record<string, string> = {};

  const organizationName =
    typeof body.organizationName === "string"
      ? body.organizationName.trim()
      : "";
  if (organizationName.length < 2 || organizationName.length > 180) {
    fieldErrors.organizationName =
      "Enter Sub-Nursery, FPO, or Estate entity name.";
  }

  const contactName =
    typeof body.contactName === "string" ? body.contactName.trim() : "";
  if (contactName.length < 2 || contactName.length > 120) {
    fieldErrors.contactName = "Enter authorized signatory name.";
  }

  const rawPhone = typeof body.phone === "string" ? body.phone : "";
  const phone = normalizeIndianPhone(rawPhone);
  if (!isValidIndianPhone(rawPhone)) {
    fieldErrors.phone = "Enter a valid 10-digit Indian mobile number.";
  }

  const regType = body.regType;
  if (!regType || !REG_TYPES.includes(regType as RegType)) {
    fieldErrors.regType = "Select registration type (GSTIN, Nursery Reg, or FPO CIN).";
  }

  const rawReg =
    typeof body.regNumber === "string" ? body.regNumber.trim().toUpperCase() : "";
  if (regType === "gstin") {
    if (!isValidGstin(normalizeGstin(rawReg))) {
      fieldErrors.regNumber = "Enter a valid 15-character Indian GSTIN.";
    }
  } else if (!/^[A-Z0-9\-/]{6,32}$/.test(rawReg)) {
    fieldErrors.regNumber =
      "Enter a valid registration / CIN code (6–32 alphanumeric chars).";
  }

  const seasonalVolumeUnits = Number(body.seasonalVolumeUnits);
  if (
    !Number.isFinite(seasonalVolumeUnits) ||
    seasonalVolumeUnits < 5_000
  ) {
    fieldErrors.seasonalVolumeUnits =
      "Minimum seasonal contract commitment is 5,000 units.";
  }

  const expectedPin = process.env.DISTRIBUTOR_ACCESS_PIN?.trim();
  if (expectedPin) {
    const providedPin =
      typeof body.accessPin === "string" ? body.accessPin.trim() : "";
    if (
      !providedPin ||
      !timingSafeEqual(sha256(providedPin), sha256(expectedPin))
    ) {
      fieldErrors.accessPin = "Invalid partner distributor PIN.";
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return NextResponse.json(
      {
        ok: false,
        error: "Distributor verification failed. Check highlighted fields.",
        fieldErrors,
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const catalog = await getCatalogCultivars();
  const rateMatrix: DistributorContractRow[] = catalog.map((cultivar) => {
    const spec = contractSpecForCategory(cultivar.category);
    const lowestSlab =
      cultivar.priceSlabs[cultivar.priceSlabs.length - 1]?.unitPriceInr ??
      cultivar.basePriceInr;
    const contractPriceInr = roundHalfInr(
      lowestSlab * (1 - spec.discountRate)
    );
    const marginVsSpotPct = Math.round(
      ((cultivar.basePriceInr - contractPriceInr) / cultivar.basePriceInr) *
        100
    );

    return {
      slug: cultivar.slug,
      name: cultivar.name,
      category: cultivar.category,
      polybagSize: cultivar.polybagSize,
      unitLabel: cultivar.unitLabel,
      spotMoq: cultivar.moq,
      spotMoqPriceInr: cultivar.basePriceInr,
      contractMinQty: Math.max(spec.minQty, cultivar.moq),
      contractPriceInr,
      marginVsSpotPct,
      leadTimeWindow: spec.leadTimeWindow,
    };
  });

  const tierCode = `HTN-DIST-${phone}`;
  const roundedVolume = Math.floor(seasonalVolumeUnits);

  if (isDatabaseConfigured()) {
    try {
      await db
        .insert(distributorLeads)
        .values({
          tierCode,
          organizationName,
          contactName,
          phone,
          regType: regType as RegType,
          regNumber: rawReg,
          seasonalVolumeUnits: roundedVolume,
        })
        .onDuplicateKeyUpdate({
          set: {
            organizationName,
            contactName,
            phone,
            regType: regType as RegType,
            regNumber: rawReg,
            seasonalVolumeUnits: roundedVolume,
          },
        });
    } catch (error) {
      console.warn(
        "[distributor-access] MySQL lead insert skipped:",
        error instanceof Error ? error.message : String(error)
      );
    }
  }

  return NextResponse.json(
    {
      ok: true,
      unlocked: true,
      distributorTierCode: tierCode,
      verifiedEntity: {
        organizationName,
        contactName,
        phone,
        regType,
        regNumber: rawReg,
        seasonalVolumeUnits: roundedVolume,
      },
      advanceBookingTerms: "30% Contract Advance · Balance at Hardening Sign-Off",
      rateMatrix,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
