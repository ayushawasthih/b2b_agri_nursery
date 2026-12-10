import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { CatalogBatch, CatalogCultivar } from "./catalog-types";
import { SEED_CULTIVARS, type SeedCultivar } from "./seed-data";

export interface LocalCatalogCultivar extends CatalogCultivar {
  isActive: boolean;
}

const LOCAL_STORE_PATH = path.join(process.cwd(), ".htn-local-catalog.json");

function mapSeedCultivar(
  seed: SeedCultivar,
  index: number
): LocalCatalogCultivar {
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
    isActive: true,
  };
}

export function getDefaultLocalCatalog(): LocalCatalogCultivar[] {
  return SEED_CULTIVARS.map((seed, index) => mapSeedCultivar(seed, index));
}

export function readLocalCatalogStore(): LocalCatalogCultivar[] {
  if (!existsSync(LOCAL_STORE_PATH)) {
    return getDefaultLocalCatalog();
  }

  try {
    const raw = readFileSync(LOCAL_STORE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((item) => ({
        ...item,
        isActive: item.isActive !== false,
      })) as LocalCatalogCultivar[];
    }
  } catch {
    // Fall back to canonical seed catalog if local JSON is corrupt
  }
  return getDefaultLocalCatalog();
}

export function writeLocalCatalogStore(items: LocalCatalogCultivar[]): void {
  writeFileSync(LOCAL_STORE_PATH, JSON.stringify(items, null, 2), "utf8");
}
