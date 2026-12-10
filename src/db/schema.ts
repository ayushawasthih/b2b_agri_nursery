import { relations } from "drizzle-orm";
import {
  boolean,
  date,
  decimal,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

export const CULTIVAR_CATEGORIES = ["graft", "plug-tray", "bulk-seed"] as const;
export type CultivarCategory = (typeof CULTIVAR_CATEGORIES)[number];

export const POLYBAG_SIZES = [
  "5x7",
  "6x8",
  "8x10",
  "10x12",
  "12x14",
  "tray-98",
  "sack-25kg",
] as const;
export type PolybagSize = (typeof POLYBAG_SIZES)[number];

export const BATCH_STATUSES = [
  "propagating",
  "hardening",
  "ready",
  "exhausted",
] as const;
export type BatchStatus = (typeof BATCH_STATUSES)[number];

export const BUYER_TYPES = [
  "orchardist",
  "fpo",
  "sub-nursery",
  "tender",
] as const;
export type BuyerType = (typeof BUYER_TYPES)[number];

export const INQUIRY_STATUSES = [
  "new",
  "proforma_sent",
  "confirmed",
  "cancelled",
] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

export const DISTRIBUTOR_REG_TYPES = [
  "gstin",
  "nursery-reg",
  "fpo-cin",
] as const;
export type DistributorRegType = (typeof DISTRIBUTOR_REG_TYPES)[number];

export interface ProformaLineItem {
  cultivarId: number;
  slug: string;
  name: string;
  category: CultivarCategory;
  polybagSize: PolybagSize;
  quantity: number;
  unitLabel: string;
  unitPriceInr: number;
  gstRatePct: number;
  lineTotalInr: number;
  batchCode?: string;
}

export const cultivars = mysqlTable(
  "cultivars",
  {
    id: int("id").autoincrement().primaryKey(),
    slug: varchar("slug", { length: 120 }).notNull().unique(),
    name: varchar("name", { length: 160 }).notNull(),
    varietyTag: varchar("variety_tag", { length: 120 }).notNull(),
    botanicalName: varchar("botanical_name", { length: 160 }).notNull(),
    category: mysqlEnum("category", CULTIVAR_CATEGORIES).notNull(),
    moq: int("moq").notNull(),
    unitLabel: varchar("unit_label", { length: 32 }).notNull(),
    unitsPerPack: int("units_per_pack").notNull().default(1),
    polybagSize: mysqlEnum("polybag_size", POLYBAG_SIZES).notNull(),
    defaultRowSpacingFt: decimal("default_row_spacing_ft", {
      precision: 5,
      scale: 2,
    }).notNull(),
    defaultPlantSpacingFt: decimal("default_plant_spacing_ft", {
      precision: 5,
      scale: 2,
    }).notNull(),
    basePriceInr: decimal("base_price_inr", {
      precision: 10,
      scale: 2,
    }).notNull(),
    gstRate: decimal("gst_rate", { precision: 5, scale: 2 })
      .notNull()
      .default("0.00"),
    hsnCode: varchar("hsn_code", { length: 16 }).notNull().default("0602"),
    imagePath: varchar("image_path", { length: 255 }).notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [
    index("idx_cultivars_category_active").on(table.category, table.isActive),
  ]
);

export const productionBatches = mysqlTable(
  "production_batches",
  {
    id: int("id").autoincrement().primaryKey(),
    cultivarId: int("cultivar_id")
      .notNull()
      .references(() => cultivars.id, { onDelete: "cascade" }),
    batchCode: varchar("batch_code", { length: 64 }).notNull().unique(),
    readyDate: date("ready_date", { mode: "string" }).notNull(),
    availableQty: int("available_qty").notNull(),
    reservedQty: int("reserved_qty").notNull().default(0),
    hardeningDays: int("hardening_days").notNull(),
    polyhouseBlock: varchar("polyhouse_block", { length: 64 }).notNull(),
    status: mysqlEnum("status", BATCH_STATUSES)
      .notNull()
      .default("propagating"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_batches_cultivar_status_ready").on(
      table.cultivarId,
      table.status,
      table.readyDate
    ),
  ]
);

export const priceSlabs = mysqlTable(
  "price_slabs",
  {
    id: int("id").autoincrement().primaryKey(),
    cultivarId: int("cultivar_id")
      .notNull()
      .references(() => cultivars.id, { onDelete: "cascade" }),
    minQty: int("min_qty").notNull(),
    maxQty: int("max_qty"),
    unitPriceInr: decimal("unit_price_inr", {
      precision: 10,
      scale: 2,
    }).notNull(),
    tierLabel: varchar("tier_label", { length: 64 }).notNull(),
  },
  (table) => [
    uniqueIndex("uq_price_slabs_cultivar_min_qty").on(
      table.cultivarId,
      table.minQty
    ),
  ]
);

export const proformaInquiries = mysqlTable(
  "proforma_inquiries",
  {
    id: int("id").autoincrement().primaryKey(),
    quoteNumber: varchar("quote_number", { length: 48 }).notNull().unique(),
    buyerType: mysqlEnum("buyer_type", BUYER_TYPES).notNull(),
    organizationName: varchar("organization_name", { length: 200 }).notNull(),
    contactName: varchar("contact_name", { length: 120 }).notNull(),
    phone: varchar("phone", { length: 20 }).notNull(),
    gstin: varchar("gstin", { length: 15 }),
    deliveryState: varchar("delivery_state", { length: 80 }).notNull(),
    deliveryDistrict: varchar("delivery_district", { length: 80 }).notNull(),
    lineItems: json("line_items").$type<ProformaLineItem[]>().notNull(),
    totalUnits: int("total_units").notNull(),
    subtotalInr: decimal("subtotal_inr", { precision: 12, scale: 2 }).notNull(),
    gstInr: decimal("gst_inr", { precision: 12, scale: 2 })
      .notNull()
      .default("0.00"),
    totalInr: decimal("total_inr", { precision: 12, scale: 2 }).notNull(),
    recommendedTruck: varchar("recommended_truck", { length: 64 }).notNull(),
    truckUtilizationPct: decimal("truck_utilization_pct", {
      precision: 6,
      scale: 2,
    }).notNull(),
    whatsappDispatched: boolean("whatsapp_dispatched").notNull().default(false),
    status: mysqlEnum("status", INQUIRY_STATUSES).notNull().default("new"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_proforma_status_created").on(table.status, table.createdAt),
  ]
);

export const distributorLeads = mysqlTable(
  "distributor_leads",
  {
    id: int("id").autoincrement().primaryKey(),
    tierCode: varchar("tier_code", { length: 40 }).notNull().unique(),
    organizationName: varchar("organization_name", { length: 200 }).notNull(),
    contactName: varchar("contact_name", { length: 120 }).notNull(),
    phone: varchar("phone", { length: 20 }).notNull(),
    regType: mysqlEnum("reg_type", DISTRIBUTOR_REG_TYPES).notNull(),
    regNumber: varchar("reg_number", { length: 48 }).notNull(),
    seasonalVolumeUnits: int("seasonal_volume_units").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("idx_distributor_created").on(table.createdAt)]
);

export const cultivarsRelations = relations(cultivars, ({ many }) => ({
  batches: many(productionBatches),
  priceSlabs: many(priceSlabs),
}));

export const productionBatchesRelations = relations(
  productionBatches,
  ({ one }) => ({
    cultivar: one(cultivars, {
      fields: [productionBatches.cultivarId],
      references: [cultivars.id],
    }),
  })
);

export const priceSlabsRelations = relations(priceSlabs, ({ one }) => ({
  cultivar: one(cultivars, {
    fields: [priceSlabs.cultivarId],
    references: [cultivars.id],
  }),
}));

export type CultivarRow = typeof cultivars.$inferSelect;
export type NewCultivarRow = typeof cultivars.$inferInsert;
export type ProductionBatchRow = typeof productionBatches.$inferSelect;
export type NewProductionBatchRow = typeof productionBatches.$inferInsert;
export type PriceSlabRow = typeof priceSlabs.$inferSelect;
export type NewPriceSlabRow = typeof priceSlabs.$inferInsert;
export type ProformaInquiryRow = typeof proformaInquiries.$inferSelect;
export type NewProformaInquiryRow = typeof proformaInquiries.$inferInsert;
export type DistributorLeadRow = typeof distributorLeads.$inferSelect;
export type NewDistributorLeadRow = typeof distributorLeads.$inferInsert;
