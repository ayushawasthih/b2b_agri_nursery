import type {
  CultivarCategory,
  PolybagSize,
  PriceSlabInput,
} from "./calc/types";
import type { SeedBatchStatus } from "./seed-data";

export interface CatalogBatch {
  id: number;
  batchCode: string;
  readyDate: string;
  availableQty: number;
  reservedQty: number;
  netAvailableQty: number;
  hardeningDays: number;
  polyhouseBlock: string;
  status: SeedBatchStatus;
}

export interface CatalogCultivar {
  id: number;
  slug: string;
  name: string;
  varietyTag: string;
  botanicalName: string;
  category: CultivarCategory;
  moq: number;
  unitLabel: "sapling" | "tray" | "kg";
  unitsPerPack: number;
  polybagSize: PolybagSize;
  defaultRowSpacingFt: number;
  defaultPlantSpacingFt: number;
  basePriceInr: number;
  gstRate: number;
  hsnCode: string;
  imagePath: string;
  batches: CatalogBatch[];
  priceSlabs: PriceSlabInput[];
}
