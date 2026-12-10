import { asc, eq } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { cultivars, db, isDatabaseConfigured } from "@/db";
import type { CatalogBatch, CatalogCultivar } from "./catalog-types";
import { SEED_CULTIVARS, type SeedCultivar } from "./seed-data";

export const CATALOG_REVALIDATE_SECONDS = 3600;
export const BATCHES_CACHE_TAG = "batches";

function mapSeedCultivar(seed: SeedCultivar, index: number): CatalogCultivar {
  const batches: CatalogBatch[] = seed.batches.map((b, bIdx) => ({
    id: (index + 1) * 100 + bIdx + 1,
    batchCode: b.batchCode,
    readyDate: b.readyDate,
    availableQty: b.availableQty,
    reservedQty: b.reservedQty,
    netAvailableQty: Math.max(0, b.availableQty - b.reservedQty),
    hardeningDays: b.hardeningDays,
    polyhouseBlock: b.polyhouseBlock,
    status: b.status,
  }));

  const priceSlabs = [...seed.priceSlabs].sort((a, b) => a.minQty - b.minQty);

  return {
    id: index + 1,
    slug: seed.slug,
    name: seed.name,
    varietyTag: seed.varietyTag,
    botanicalName: seed.botanicalName,
    category: seed.category,
    moq: seed.moq,
    unitLabel: seed.unitLabel,
    unitsPerPack: seed.unitsPerPack,
    polybagSize: seed.polybagSize,
    defaultRowSpacingFt: seed.defaultRowSpacingFt,
    defaultPlantSpacingFt: seed.defaultPlantSpacingFt,
    basePriceInr: seed.basePriceInr,
    gstRate: seed.gstRate,
    hsnCode: seed.hsnCode,
    imagePath: seed.imagePath,
    batches,
    priceSlabs,
  };
}

function getFallbackSeedCatalog(): CatalogCultivar[] {
  return SEED_CULTIVARS.map((seed, index) => mapSeedCultivar(seed, index));
}

async function fetchCatalogFromDbOrSeed(): Promise<{
  cultivars: CatalogCultivar[];
  source: "mysql" | "seed";
}> {
  if (!isDatabaseConfigured()) {
    return { cultivars: getFallbackSeedCatalog(), source: "seed" };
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
    return { cultivars: getFallbackSeedCatalog(), source: "seed" };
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
