import { asc, eq } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import {
  CULTIVAR_CATEGORIES,
  POLYBAG_SIZES,
  type CultivarCategory,
  type PolybagSize,
  cultivars,
  db,
  isDatabaseConfigured,
  priceSlabs,
  productionBatches,
} from "@/db";
import { requireAdminAuth } from "@/lib/admin-auth";
import { BATCHES_CACHE_TAG, getAdminCultivarsList } from "@/lib/catalog";
import {
  readLocalCatalogStore,
  writeLocalCatalogStore,
} from "@/lib/local-catalog-store";
import { NO_STORE_HEADERS, readBoundedJsonBody } from "@/lib/rate-limit";

interface PriceSlabPayload {
  minQty?: unknown;
  maxQty?: unknown;
  unitPriceInr?: unknown;
  tierLabel?: unknown;
}

function revalidateCatalogPages(slug: string) {
  revalidateTag(BATCHES_CACHE_TAG);
  revalidatePath("/");
  revalidatePath("/proforma");
  revalidatePath("/dpr-vault");
  revalidatePath("/contract-farming");
  revalidatePath("/sitemap.xml");
  revalidatePath(`/catalog/${slug}`);
  revalidatePath("/catalog/[slug]", "page");
}

function slugifyName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function defaultsForCategory(category: CultivarCategory): {
  unitLabel: "sapling" | "tray" | "kg";
  unitsPerPack: number;
  polybagSize: PolybagSize;
  defaultRowSpacingFt: number;
  defaultPlantSpacingFt: number;
  hsnCode: string;
  defaultImagePath: string;
  defaultTag: string;
} {
  switch (category) {
    case "graft":
      return {
        unitLabel: "sapling",
        unitsPerPack: 1,
        polybagSize: "8x10",
        defaultRowSpacingFt: 10,
        defaultPlantSpacingFt: 10,
        hsnCode: "0602",
        defaultImagePath: "/images/nursery/hardened-grafted-saplings.webp",
        defaultTag: "Healthy Grafted Nursery Plant",
      };
    case "plug-tray":
      return {
        unitLabel: "tray",
        unitsPerPack: 98,
        polybagSize: "tray-98",
        defaultRowSpacingFt: 3,
        defaultPlantSpacingFt: 1.5,
        hsnCode: "0602",
        defaultImagePath: "/images/nursery/disease-free-polyhouse-trays.webp",
        defaultTag: "98-Cavity Disease-Free Pro-Tray",
      };
    case "bulk-seed":
      return {
        unitLabel: "kg",
        unitsPerPack: 25,
        polybagSize: "sack-25kg",
        defaultRowSpacingFt: 1,
        defaultPlantSpacingFt: 0.5,
        hsnCode: "1209",
        defaultImagePath: "/images/nursery/mother-orchard-blocks.webp",
        defaultTag: "Certified High-Germination Seed Lot",
      };
  }
}

function parseSlabs(
  rawSlabs: unknown
):
  | {
      ok: true;
      slabs: Array<{
        minQty: number;
        maxQty: number | null;
        unitPriceInr: number;
        tierLabel: string;
      }>;
    }
  | { ok: false; error: string } {
  if (!Array.isArray(rawSlabs) || rawSlabs.length === 0 || rawSlabs.length > 10) {
    return { ok: false, error: "Provide 1 to 10 price slabs." };
  }

  const cleanSlabs: Array<{
    minQty: number;
    maxQty: number | null;
    unitPriceInr: number;
    tierLabel: string;
  }> = [];
  const seenMinQtys = new Set<number>();

  for (const raw of rawSlabs as PriceSlabPayload[]) {
    const minQty = Number(raw.minQty);
    const maxQty =
      raw.maxQty === null || raw.maxQty === undefined || raw.maxQty === ""
        ? null
        : Number(raw.maxQty);
    const unitPriceInr = Number(raw.unitPriceInr);
    const tierLabel =
      typeof raw.tierLabel === "string" ? raw.tierLabel.trim() : "";

    if (!Number.isInteger(minQty) || minQty < 1) {
      return { ok: false, error: "Each slab minQty must be an integer >= 1." };
    }
    if (seenMinQtys.has(minQty)) {
      return {
        ok: false,
        error: `Duplicate minQty (${minQty}) in price slabs.`,
      };
    }
    seenMinQtys.add(minQty);

    if (maxQty !== null && (!Number.isInteger(maxQty) || maxQty < minQty)) {
      return {
        ok: false,
        error: "Slab maxQty must be null or an integer >= minQty.",
      };
    }
    if (
      !Number.isFinite(unitPriceInr) ||
      unitPriceInr <= 0 ||
      unitPriceInr > 1_000_000
    ) {
      return { ok: false, error: "Each slab unitPriceInr must be > 0." };
    }
    if (tierLabel.length < 2 || tierLabel.length > 64) {
      return {
        ok: false,
        error: "Each slab tierLabel must be 2–64 characters.",
      };
    }

    cleanSlabs.push({ minQty, maxQty, unitPriceInr, tierLabel });
  }

  cleanSlabs.sort((a, b) => a.minQty - b.minQty);
  return { ok: true, slabs: cleanSlabs };
}

export async function GET(request: Request) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  const { cultivars: list, mode } = await getAdminCultivarsList();
  return NextResponse.json(
    {
      ok: true,
      mode,
      cultivars: list.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        varietyTag: c.varietyTag,
        botanicalName: c.botanicalName,
        category: c.category,
        moq: c.moq,
        unitLabel: c.unitLabel,
        unitsPerPack: c.unitsPerPack,
        polybagSize: c.polybagSize,
        defaultRowSpacingFt: c.defaultRowSpacingFt,
        defaultPlantSpacingFt: c.defaultPlantSpacingFt,
        basePriceInr: c.basePriceInr,
        imagePath: c.imagePath,
        isActive: c.isActive,
        priceSlabs: c.priceSlabs,
      })),
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}

export async function POST(request: Request) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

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

  const body = bodyResult.data as Record<string, unknown>;

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (name.length < 2 || name.length > 160) {
    return NextResponse.json(
      { ok: false, error: "Product name must be 2–160 characters." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const categoryRaw = typeof body.category === "string" ? body.category : "";
  if (!CULTIVAR_CATEGORIES.includes(categoryRaw as CultivarCategory)) {
    return NextResponse.json(
      { ok: false, error: "Category must be graft, plug-tray, or bulk-seed." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }
  const category = categoryRaw as CultivarCategory;
  const catDefaults = defaultsForCategory(category);

  let slug =
    typeof body.slug === "string" && body.slug.trim().length > 0
      ? slugifyName(body.slug.trim())
      : slugifyName(name);
  if (slug.length < 2) {
    slug = `plant-${Date.now()}`;
  }

  const varietyTag =
    typeof body.varietyTag === "string" && body.varietyTag.trim().length >= 2
      ? body.varietyTag.trim().slice(0, 120)
      : catDefaults.defaultTag;

  const botanicalName =
    typeof body.botanicalName === "string" &&
    body.botanicalName.trim().length >= 2
      ? body.botanicalName.trim().slice(0, 160)
      : name.slice(0, 160);

  const moq = Number(body.moq);
  if (!Number.isInteger(moq) || moq < 1 || moq > 1_000_000) {
    return NextResponse.json(
      { ok: false, error: "MOQ must be a positive integer." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const basePriceInr = Number(body.basePriceInr);
  if (
    !Number.isFinite(basePriceInr) ||
    basePriceInr <= 0 ||
    basePriceInr > 1_000_000
  ) {
    return NextResponse.json(
      { ok: false, error: "basePriceInr must be a positive number." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const rowSpacingFt =
    body.defaultRowSpacingFt !== undefined
      ? Number(body.defaultRowSpacingFt)
      : catDefaults.defaultRowSpacingFt;
  const plantSpacingFt =
    body.defaultPlantSpacingFt !== undefined
      ? Number(body.defaultPlantSpacingFt)
      : catDefaults.defaultPlantSpacingFt;
  if (
    !Number.isFinite(rowSpacingFt) ||
    rowSpacingFt <= 0 ||
    !Number.isFinite(plantSpacingFt) ||
    plantSpacingFt <= 0
  ) {
    return NextResponse.json(
      { ok: false, error: "Row and plant spacing must be positive numbers." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const polybagSize =
    typeof body.polybagSize === "string" &&
    POLYBAG_SIZES.includes(body.polybagSize as PolybagSize)
      ? (body.polybagSize as PolybagSize)
      : catDefaults.polybagSize;

  const rawImagePath =
    typeof body.imagePath === "string" ? body.imagePath.trim() : "";
  const imagePath =
    rawImagePath.startsWith("/images/") || rawImagePath.startsWith("https://")
      ? rawImagePath.slice(0, 255)
      : catDefaults.defaultImagePath;

  const initialBatchQty =
    body.initialBatchQty !== undefined ? Number(body.initialBatchQty) : 10_000;
  if (!Number.isInteger(initialBatchQty) || initialBatchQty < 0) {
    return NextResponse.json(
      { ok: false, error: "initialBatchQty must be a non-negative integer." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const defaultSlabs = [
    {
      minQty: moq,
      maxQty: null,
      unitPriceInr: basePriceInr,
      tierLabel: `MOQ Lot (${moq}+)`,
    },
  ];
  const parsedSlabs =
    body.priceSlabs !== undefined
      ? parseSlabs(body.priceSlabs)
      : { ok: true as const, slabs: defaultSlabs };
  if (!parsedSlabs.ok) {
    return NextResponse.json(
      { ok: false, error: parsedSlabs.error },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const batchCode = `${slug
    .replace(/[^a-z0-9]/gi, "")
    .toUpperCase()
    .slice(0, 6)}-${String(Date.now()).slice(-4)}`;

  if (isDatabaseConfigured()) {
    try {
      const existing = await db
        .select({ id: cultivars.id })
        .from(cultivars)
        .where(eq(cultivars.slug, slug))
        .limit(1);

      if (existing.length > 0) {
        slug = `${slug.slice(0, 68)}-${String(Date.now()).slice(-4)}`;
      }

      const createdId = await db.transaction(async (tx) => {
        const [inserted] = await tx.insert(cultivars).values({
          slug,
          name,
          varietyTag,
          botanicalName,
          category,
          moq,
          unitLabel: catDefaults.unitLabel,
          unitsPerPack: catDefaults.unitsPerPack,
          polybagSize,
          defaultRowSpacingFt: rowSpacingFt.toFixed(2),
          defaultPlantSpacingFt: plantSpacingFt.toFixed(2),
          basePriceInr: basePriceInr.toFixed(2),
          gstRate: "0.00",
          hsnCode: catDefaults.hsnCode,
          imagePath,
          isActive: true,
        });

        const cultivarId = Number(inserted.insertId);
        await tx.insert(priceSlabs).values(
          parsedSlabs.slabs.map((slab) => ({
            cultivarId,
            minQty: slab.minQty,
            maxQty: slab.maxQty,
            unitPriceInr: slab.unitPriceInr.toFixed(2),
            tierLabel: slab.tierLabel,
          }))
        );

        await tx.insert(productionBatches).values({
          cultivarId,
          batchCode,
          readyDate: todayIso,
          availableQty: initialBatchQty,
          reservedQty: 0,
          hardeningDays: category === "plug-tray" ? 20 : 30,
          polyhouseBlock: "Main Nursery Block",
          status: "ready",
        });

        return cultivarId;
      });

      revalidateCatalogPages(slug);

      return NextResponse.json(
        {
          ok: true,
          persisted: true,
          cultivar: {
            id: createdId,
            slug,
            name,
            varietyTag,
            botanicalName,
            category,
            moq,
            unitLabel: catDefaults.unitLabel,
            unitsPerPack: catDefaults.unitsPerPack,
            polybagSize,
            defaultRowSpacingFt: rowSpacingFt,
            defaultPlantSpacingFt: plantSpacingFt,
            basePriceInr,
            imagePath,
            isActive: true,
            priceSlabs: parsedSlabs.slabs,
          },
          note: `Created "${name}" in MySQL and refreshed live storefront.`,
        },
        { status: 201, headers: NO_STORE_HEADERS }
      );
    } catch (error) {
      return NextResponse.json(
        {
          ok: false,
          error:
            error instanceof Error
              ? `MySQL product creation failed: ${error.message}`
              : "MySQL product creation failed.",
        },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }
  }

  // Local demo store persistence
  const store = readLocalCatalogStore();
  if (store.some((c) => c.slug === slug)) {
    slug = `${slug.slice(0, 68)}-${String(Date.now()).slice(-4)}`;
  }

  const nextId =
    store.reduce((max, item) => Math.max(max, item.id), 0) + 1;
  const created = {
    id: nextId,
    slug,
    name,
    varietyTag,
    botanicalName,
    category,
    moq,
    unitLabel: catDefaults.unitLabel,
    unitsPerPack: catDefaults.unitsPerPack,
    polybagSize,
    defaultRowSpacingFt: rowSpacingFt,
    defaultPlantSpacingFt: plantSpacingFt,
    basePriceInr,
    gstRate: 0,
    hsnCode: catDefaults.hsnCode,
    imagePath,
    isActive: true,
    batches: [
      {
        id: nextId * 100 + 1,
        batchCode,
        readyDate: todayIso,
        availableQty: initialBatchQty,
        reservedQty: 0,
        netAvailableQty: initialBatchQty,
        hardeningDays: category === "plug-tray" ? 20 : 30,
        polyhouseBlock: "Main Nursery Block",
        status: "ready" as const,
      },
    ],
    priceSlabs: parsedSlabs.slabs,
  };

  store.push(created);
  writeLocalCatalogStore(store);
  revalidateCatalogPages(slug);

  return NextResponse.json(
    {
      ok: true,
      persisted: true,
      cultivar: created,
      note: `Added "${name}" locally (.htn-local-catalog.json) and refreshed storefront.`,
    },
    { status: 201, headers: NO_STORE_HEADERS }
  );
}

export async function PATCH(request: Request) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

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

  const body = bodyResult.data as Record<string, unknown>;

  const slug = typeof body.slug === "string" ? body.slug.trim() : "";
  if (!/^[a-z0-9-]{2,120}$/.test(slug)) {
    return NextResponse.json(
      { ok: false, error: "Valid cultivar slug is required." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const basePriceInr = Number(body.basePriceInr);
  if (
    !Number.isFinite(basePriceInr) ||
    basePriceInr <= 0 ||
    basePriceInr > 1_000_000
  ) {
    return NextResponse.json(
      { ok: false, error: "basePriceInr must be a positive number." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  let nextName: string | undefined;
  if (body.name !== undefined) {
    if (typeof body.name !== "string" || body.name.trim().length < 2 || body.name.trim().length > 160) {
      return NextResponse.json(
        { ok: false, error: "Product name must be 2–160 characters." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    nextName = body.name.trim();
  }

  let nextVarietyTag: string | undefined;
  if (body.varietyTag !== undefined) {
    if (typeof body.varietyTag !== "string" || body.varietyTag.trim().length < 2 || body.varietyTag.trim().length > 120) {
      return NextResponse.json(
        { ok: false, error: "Product benefit/tag must be 2–120 characters." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    nextVarietyTag = body.varietyTag.trim();
  }

  let nextMoq: number | undefined;
  if (body.moq !== undefined) {
    const parsedMoq = Number(body.moq);
    if (!Number.isInteger(parsedMoq) || parsedMoq < 1 || parsedMoq > 1_000_000) {
      return NextResponse.json(
        { ok: false, error: "MOQ must be a positive integer." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    nextMoq = parsedMoq;
  }

  let nextIsActive: boolean | undefined;
  if (body.isActive !== undefined) {
    if (typeof body.isActive !== "boolean") {
      return NextResponse.json(
        { ok: false, error: "isActive must be boolean." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    nextIsActive = body.isActive;
  }

  let nextImagePath: string | undefined;
  if (body.imagePath !== undefined) {
    if (typeof body.imagePath !== "string") {
      return NextResponse.json(
        { ok: false, error: "imagePath must be a string." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    const cleanPath = body.imagePath.trim();
    if (
      cleanPath.length < 5 ||
      cleanPath.length > 255 ||
      (!cleanPath.startsWith("/images/") && !cleanPath.startsWith("https://"))
    ) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "imagePath must start with /images/ or https:// (5–255 chars).",
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    nextImagePath = cleanPath;
  }

  const parsedSlabs = parseSlabs(body.priceSlabs);
  if (!parsedSlabs.ok) {
    return NextResponse.json(
      { ok: false, error: parsedSlabs.error },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  if (isDatabaseConfigured()) {
    try {
      const [existing] = await db
        .select({ id: cultivars.id })
        .from(cultivars)
        .where(eq(cultivars.slug, slug))
        .orderBy(asc(cultivars.id))
        .limit(1);

      if (!existing) {
        return NextResponse.json(
          {
            ok: false,
            error: `Cultivar "${slug}" not found in MySQL. Run "Seed Catalog to MySQL" first.`,
          },
          { status: 404, headers: NO_STORE_HEADERS }
        );
      }

      await db.transaction(async (tx) => {
        await tx
          .update(cultivars)
          .set({
            basePriceInr: basePriceInr.toFixed(2),
            ...(nextName !== undefined ? { name: nextName } : {}),
            ...(nextVarietyTag !== undefined
              ? { varietyTag: nextVarietyTag }
              : {}),
            ...(nextMoq !== undefined ? { moq: nextMoq } : {}),
            ...(nextIsActive !== undefined ? { isActive: nextIsActive } : {}),
            ...(nextImagePath ? { imagePath: nextImagePath } : {}),
          })
          .where(eq(cultivars.id, existing.id));

        await tx
          .delete(priceSlabs)
          .where(eq(priceSlabs.cultivarId, existing.id));

        await tx.insert(priceSlabs).values(
          parsedSlabs.slabs.map((slab) => ({
            cultivarId: existing.id,
            minQty: slab.minQty,
            maxQty: slab.maxQty,
            unitPriceInr: slab.unitPriceInr.toFixed(2),
            tierLabel: slab.tierLabel,
          }))
        );
      });

      revalidateCatalogPages(slug);

      return NextResponse.json(
        {
          ok: true,
          persisted: true,
          slug,
          name: nextName,
          basePriceInr,
          imagePath: nextImagePath,
          priceSlabs: parsedSlabs.slabs,
          note: `Saved changes for ${nextName ?? slug} in MySQL and refreshed storefront.`,
        },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    } catch (error) {
      return NextResponse.json(
        {
          ok: false,
          error:
            error instanceof Error
              ? `MySQL cultivar update failed: ${error.message}`
              : "MySQL cultivar update failed.",
        },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }
  }

  // Local demo store update
  const store = readLocalCatalogStore();
  const idx = store.findIndex((c) => c.slug === slug);
  const existingItem = idx >= 0 ? store[idx] : undefined;
  if (!existingItem) {
    return NextResponse.json(
      { ok: false, error: `Cultivar "${slug}" not found.` },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  const updatedItem = {
    ...existingItem,
    basePriceInr,
    ...(nextName !== undefined ? { name: nextName } : {}),
    ...(nextVarietyTag !== undefined ? { varietyTag: nextVarietyTag } : {}),
    ...(nextMoq !== undefined ? { moq: nextMoq } : {}),
    ...(nextIsActive !== undefined ? { isActive: nextIsActive } : {}),
    ...(nextImagePath ? { imagePath: nextImagePath } : {}),
    priceSlabs: parsedSlabs.slabs,
  };
  store[idx] = updatedItem;
  writeLocalCatalogStore(store);
  revalidateCatalogPages(slug);

  return NextResponse.json(
    {
      ok: true,
      persisted: true,
      slug,
      name: updatedItem.name,
      basePriceInr,
      imagePath: updatedItem.imagePath,
      priceSlabs: parsedSlabs.slabs,
      note: `Saved changes for "${updatedItem.name}" locally and refreshed storefront.`,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
