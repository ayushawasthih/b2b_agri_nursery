import { eq } from "drizzle-orm";
import {
  cultivars,
  db,
  isDatabaseConfigured,
  priceSlabs,
  productionBatches,
} from "@/db";
import { SEED_CULTIVARS } from "./seed-data";

export interface SeedSummary {
  cultivarsUpserted: number;
  batchesUpserted: number;
  slabsUpserted: number;
}

/**
 * Idempotently seeds canonical cultivars, production batches, and price slabs
 * from src/lib/seed-data.ts into MySQL using onDuplicateKeyUpdate.
 */
export async function seedCatalogToMysql(): Promise<SeedSummary> {
  if (!isDatabaseConfigured()) {
    throw new Error(
      "MySQL is not configured. Set DB_HOST/DB_USER/DB_PASSWORD/DB_NAME or DATABASE_URL."
    );
  }

  let cultivarsUpserted = 0;
  let batchesUpserted = 0;
  let slabsUpserted = 0;

  for (const seed of SEED_CULTIVARS) {
    await db
      .insert(cultivars)
      .values({
        slug: seed.slug,
        name: seed.name,
        varietyTag: seed.varietyTag,
        botanicalName: seed.botanicalName,
        category: seed.category,
        moq: seed.moq,
        unitLabel: seed.unitLabel,
        unitsPerPack: seed.unitsPerPack,
        polybagSize: seed.polybagSize,
        defaultRowSpacingFt: seed.defaultRowSpacingFt.toFixed(2),
        defaultPlantSpacingFt: seed.defaultPlantSpacingFt.toFixed(2),
        basePriceInr: seed.basePriceInr.toFixed(2),
        gstRate: seed.gstRate.toFixed(2),
        hsnCode: seed.hsnCode,
        imagePath: seed.imagePath,
        isActive: true,
      })
      .onDuplicateKeyUpdate({
        set: {
          name: seed.name,
          varietyTag: seed.varietyTag,
          botanicalName: seed.botanicalName,
          category: seed.category,
          moq: seed.moq,
          unitLabel: seed.unitLabel,
          unitsPerPack: seed.unitsPerPack,
          polybagSize: seed.polybagSize,
          defaultRowSpacingFt: seed.defaultRowSpacingFt.toFixed(2),
          defaultPlantSpacingFt: seed.defaultPlantSpacingFt.toFixed(2),
          basePriceInr: seed.basePriceInr.toFixed(2),
          gstRate: seed.gstRate.toFixed(2),
          hsnCode: seed.hsnCode,
          imagePath: seed.imagePath,
          isActive: true,
        },
      });
    cultivarsUpserted += 1;

    const [row] = await db
      .select({ id: cultivars.id })
      .from(cultivars)
      .where(eq(cultivars.slug, seed.slug))
      .limit(1);

    if (!row) {
      throw new Error(`Failed to resolve cultivar ID after upsert for ${seed.slug}`);
    }

    for (const batch of seed.batches) {
      await db
        .insert(productionBatches)
        .values({
          cultivarId: row.id,
          batchCode: batch.batchCode,
          readyDate: batch.readyDate,
          availableQty: batch.availableQty,
          reservedQty: batch.reservedQty,
          hardeningDays: batch.hardeningDays,
          polyhouseBlock: batch.polyhouseBlock,
          status: batch.status,
        })
        .onDuplicateKeyUpdate({
          set: {
            cultivarId: row.id,
            readyDate: batch.readyDate,
            availableQty: batch.availableQty,
            reservedQty: batch.reservedQty,
            hardeningDays: batch.hardeningDays,
            polyhouseBlock: batch.polyhouseBlock,
            status: batch.status,
          },
        });
      batchesUpserted += 1;
    }

    for (const slab of seed.priceSlabs) {
      await db
        .insert(priceSlabs)
        .values({
          cultivarId: row.id,
          minQty: slab.minQty,
          maxQty: slab.maxQty,
          unitPriceInr: slab.unitPriceInr.toFixed(2),
          tierLabel: slab.tierLabel,
        })
        .onDuplicateKeyUpdate({
          set: {
            maxQty: slab.maxQty,
            unitPriceInr: slab.unitPriceInr.toFixed(2),
            tierLabel: slab.tierLabel,
          },
        });
      slabsUpserted += 1;
    }
  }

  return {
    cultivarsUpserted,
    batchesUpserted,
    slabsUpserted,
  };
}
