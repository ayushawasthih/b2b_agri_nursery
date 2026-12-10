import { asc, eq } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { cultivars, db, isDatabaseConfigured } from "@/db";
import type { CatalogCultivar } from "./catalog-types";
import {
  getDefaultLocalCatalog,
  readLocalCatalogStore,
  type LocalCatalogCultivar,
} from "./local-catalog-store";

export const CATALOG_REVALIDATE_SECONDS = 3600;
export const BATCHES_CACHE_TAG = "batches";

function getFallbackSeedCatalog(): CatalogCultivar[] {
  return getDefaultLocalCatalog().map(({ isActive: _active, ...rest }) => rest);
}

function getLocalActiveCatalog(): CatalogCultivar[] {
  return readLocalCatalogStore()
    .filter((c) => c.isActive !== false)
    .map(({ isActive: _active, ...rest }) => rest);
}

async function fetchCatalogFromDbOrSeed(): Promise<{
  cultivars: CatalogCultivar[];
  source: "mysql" | "seed";
}> {
  if (!isDatabaseConfigured()) {
    return { cultivars: getLocalActiveCatalog(), source: "seed" };
  }

  const rows = await db.query.cultivars.findMany({
    where: eq(cultivars.isActive, true),
    with: {
      batches: true,
      priceSlabs: true,
    },
    orderBy: [asc(cultivars.id)],
  });

  if (rows.length === 0) {
    return { cultivars: getFallbackSeedCatalog(), source: "seed" };
  }

  const mapped: CatalogCultivar[] = rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    varietyTag: row.varietyTag,
    botanicalName: row.botanicalName,
    category: row.category,
    moq: row.moq,
    unitLabel: row.unitLabel as "sapling" | "tray" | "kg",
    unitsPerPack: row.unitsPerPack,
    polybagSize: row.polybagSize,
    defaultRowSpacingFt: Number(row.defaultRowSpacingFt),
    defaultPlantSpacingFt: Number(row.defaultPlantSpacingFt),
    basePriceInr: Number(row.basePriceInr),
    gstRate: Number(row.gstRate),
    hsnCode: row.hsnCode,
    imagePath: row.imagePath,
    batches: row.batches
      .map((b) => ({
        id: b.id,
        batchCode: b.batchCode,
        readyDate: b.readyDate,
        availableQty: b.availableQty,
        reservedQty: b.reservedQty,
        netAvailableQty: Math.max(0, b.availableQty - b.reservedQty),
        hardeningDays: b.hardeningDays,
        polyhouseBlock: b.polyhouseBlock,
        status: b.status,
      }))
      .sort((a, b) => a.readyDate.localeCompare(b.readyDate)),
    priceSlabs: row.priceSlabs
      .map((s) => ({
        minQty: s.minQty,
        maxQty: s.maxQty ?? null,
        unitPriceInr: Number(s.unitPriceInr),
        tierLabel: s.tierLabel,
      }))
      .sort((a, b) => a.minQty - b.minQty),
  }));

  return { cultivars: mapped, source: "mysql" };
}

const getCachedCatalogSnapshot = unstable_cache(
  fetchCatalogFromDbOrSeed,
  ["catalog-snapshot-v1"],
  {
    revalidate: CATALOG_REVALIDATE_SECONDS,
    tags: [BATCHES_CACHE_TAG],
  }
);

// Keep fallback outside unstable_cache so transient MySQL errors are never cached for 3600s.
export async function getCatalogSnapshot(): Promise<{
  cultivars: CatalogCultivar[];
  source: "mysql" | "seed";
}> {
  try {
    return await getCachedCatalogSnapshot();
  } catch (error) {
    console.warn(
      "[catalog] MySQL unavailable during catalog read; serving seed catalog fallback.",
      error instanceof Error ? error.message : String(error)
    );
    return { cultivars: getLocalActiveCatalog(), source: "seed" };
  }
}

export async function getCatalogCultivars(): Promise<CatalogCultivar[]> {
  const snapshot = await getCatalogSnapshot();
  return snapshot.cultivars;
}

export async function getCultivarBySlug(
  slug: string
): Promise<CatalogCultivar | null> {
  const all = await getCatalogCultivars();
  return all.find((item) => item.slug === slug) ?? null;
}

/**
 * Uncached admin read returning all cultivars (including hidden/inactive rows).
 */
export async function getAdminCultivarsList(): Promise<{
  cultivars: LocalCatalogCultivar[];
  mode: "mysql" | "demo";
}> {
  if (!isDatabaseConfigured()) {
    return { cultivars: readLocalCatalogStore(), mode: "demo" };
  }

  try {
    const rows = await db.query.cultivars.findMany({
      with: {
        batches: true,
        priceSlabs: true,
      },
      orderBy: [asc(cultivars.id)],
    });

    if (rows.length === 0) {
      return { cultivars: getDefaultLocalCatalog(), mode: "mysql" };
    }

    const mapped: LocalCatalogCultivar[] = rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      varietyTag: row.varietyTag,
      botanicalName: row.botanicalName,
      category: row.category,
      moq: row.moq,
      unitLabel: row.unitLabel as "sapling" | "tray" | "kg",
      unitsPerPack: row.unitsPerPack,
      polybagSize: row.polybagSize,
      defaultRowSpacingFt: Number(row.defaultRowSpacingFt),
      defaultPlantSpacingFt: Number(row.defaultPlantSpacingFt),
      basePriceInr: Number(row.basePriceInr),
      gstRate: Number(row.gstRate),
      hsnCode: row.hsnCode,
      imagePath: row.imagePath,
      isActive: row.isActive,
      batches: row.batches
        .map((b) => ({
          id: b.id,
          batchCode: b.batchCode,
          readyDate: b.readyDate,
          availableQty: b.availableQty,
          reservedQty: b.reservedQty,
          netAvailableQty: Math.max(0, b.availableQty - b.reservedQty),
          hardeningDays: b.hardeningDays,
          polyhouseBlock: b.polyhouseBlock,
          status: b.status,
        }))
        .sort((a, b) => a.readyDate.localeCompare(b.readyDate)),
      priceSlabs: row.priceSlabs
        .map((s) => ({
          minQty: s.minQty,
          maxQty: s.maxQty ?? null,
          unitPriceInr: Number(s.unitPriceInr),
          tierLabel: s.tierLabel,
        }))
        .sort((a, b) => a.minQty - b.minQty),
    }));

    return { cultivars: mapped, mode: "mysql" };
  } catch {
    return { cultivars: readLocalCatalogStore(), mode: "demo" };
  }
}
