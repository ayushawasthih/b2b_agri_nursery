import { desc, eq } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import {
  BATCH_STATUSES,
  type BatchStatus,
  db,
  isDatabaseConfigured,
  productionBatches,
  proformaInquiries,
} from "@/db";
import { verifyAdminToken } from "@/lib/admin-auth";
import { BATCHES_CACHE_TAG, getCatalogCultivars } from "@/lib/catalog";
import { NO_STORE_HEADERS, readBoundedJsonBody } from "@/lib/rate-limit";

function unauthorizedResponse(reason?: string) {
  return NextResponse.json(
    {
      ok: false,
      error:
        reason === "UNCONFIGURED"
          ? "ADMIN_SECRET_TOKEN is not configured on the server."
          : "Unauthorized: valid ADMIN_SECRET_TOKEN required.",
    },
    { status: 401, headers: NO_STORE_HEADERS }
  );
}

export async function GET(request: Request) {
  const auth = verifyAdminToken(request);
  if (!auth.ok) {
    return unauthorizedResponse(auth.reason);
  }

  const catalog = await getCatalogCultivars();
  const batches = catalog.flatMap((c) =>
    c.batches.map((b) => ({
      cultivarSlug: c.slug,
      cultivarName: c.name,
      unitLabel: c.unitLabel,
      ...b,
    }))
  );

  let mode: "mysql" | "demo" = "demo";
  let recentInquiries: Array<{
    quoteNumber: string;
    buyerType: string;
    organizationName: string;
    phone: string;
    deliveryDistrict: string;
    deliveryState: string;
    totalUnits: number;
    totalInr: string;
    status: string;
    createdAt: string;
  }> = [];

  if (isDatabaseConfigured()) {
    try {
      const rows = await db
        .select({
          quoteNumber: proformaInquiries.quoteNumber,
          buyerType: proformaInquiries.buyerType,
          organizationName: proformaInquiries.organizationName,
          phone: proformaInquiries.phone,
          deliveryDistrict: proformaInquiries.deliveryDistrict,
          deliveryState: proformaInquiries.deliveryState,
          totalUnits: proformaInquiries.totalUnits,
          totalInr: proformaInquiries.totalInr,
          status: proformaInquiries.status,
          createdAt: proformaInquiries.createdAt,
        })
        .from(proformaInquiries)
        .orderBy(desc(proformaInquiries.id))
        .limit(20);

      mode = "mysql";
      recentInquiries = rows.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
      }));
    } catch {
      mode = "demo";
    }
  }

  return NextResponse.json(
    {
      ok: true,
      mode,
      batches,
      recentInquiries,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}

export async function PATCH(request: Request) {
  const auth = verifyAdminToken(request);
  if (!auth.ok) {
    return unauthorizedResponse(auth.reason);
  }

  const bodyResult = await readBoundedJsonBody(request, 16_384);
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

  const body = bodyResult.data as {
    batchCode?: unknown;
    availableQty?: unknown;
    reservedQty?: unknown;
    status?: unknown;
  };

  const batchCode =
    typeof body.batchCode === "string" ? body.batchCode.trim() : "";
  if (!batchCode || batchCode.length > 64) {
    return NextResponse.json(
      { ok: false, error: "Valid batchCode is required." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const updates: {
    availableQty?: number;
    reservedQty?: number;
    status?: BatchStatus;
  } = {};

  if (body.availableQty !== undefined) {
    const qty = Number(body.availableQty);
    if (!Number.isInteger(qty) || qty < 0) {
      return NextResponse.json(
        { ok: false, error: "availableQty must be a non-negative integer." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    updates.availableQty = qty;
  }

  if (body.reservedQty !== undefined) {
    const resQty = Number(body.reservedQty);
    if (!Number.isInteger(resQty) || resQty < 0) {
      return NextResponse.json(
        { ok: false, error: "reservedQty must be a non-negative integer." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    updates.reservedQty = resQty;
  }

  if (body.status !== undefined) {
    if (
      typeof body.status !== "string" ||
      !BATCH_STATUSES.includes(body.status as BatchStatus)
    ) {
      return NextResponse.json(
        { ok: false, error: "Invalid batch status value." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    updates.status = body.status as BatchStatus;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { ok: false, error: "Provide availableQty, reservedQty, or status to update." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  let persisted = false;
  if (isDatabaseConfigured()) {
    try {
      await db
        .update(productionBatches)
        .set(updates)
        .where(eq(productionBatches.batchCode, batchCode));
      persisted = true;
    } catch (error) {
      return NextResponse.json(
        {
          ok: false,
          error:
            error instanceof Error
              ? `MySQL batch update failed: ${error.message}`
              : "MySQL batch update failed.",
        },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }
  }

  revalidateTag(BATCHES_CACHE_TAG);
  revalidatePath("/");
  revalidatePath("/proforma");
  revalidatePath("/catalog/[slug]", "page");

  return NextResponse.json(
    {
      ok: true,
      persisted,
      batchCode,
      updates,
      note: persisted
        ? "Batch updated in MySQL and ISR cache revalidated."
        : "Demo mode (MySQL not configured): ISR cache revalidated; configure DATABASE_URL to persist batch edits.",
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
