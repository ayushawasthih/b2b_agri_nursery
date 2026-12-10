import { getPool } from "../src/db";
import { seedCatalogToMysql } from "../src/lib/db-seed";

async function main() {
  const summary = await seedCatalogToMysql();
  console.log(
    `[db:seed] Upserted ${summary.cultivarsUpserted} cultivars, ${summary.batchesUpserted} batches, ${summary.slabsUpserted} price slabs.`
  );
}

main()
  .catch((error) => {
    console.error("[db:seed] Error:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await getPool().end();
  });
