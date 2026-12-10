import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { requireAdminAuth } from "@/lib/admin-auth";
import { BATCHES_CACHE_TAG } from "@/lib/catalog";
import { seedCatalogToMysql } from "@/lib/db-seed";
import { NO_STORE_HEADERS } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        seeded: false,
        error:
          "MySQL is not configured. Set DB_HOST/DB_USER/DB_PASSWORD/DB_NAME or DATABASE_URL before seeding.",
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const summary = await seedCatalogToMysql();

    revalidateTag(BATCHES_CACHE_TAG);
    revalidatePath("/");
    revalidatePath("/proforma");
    revalidatePath("/dpr-vault");
    revalidatePath("/contract-farming");

    return NextResponse.json(
      {
        ok: true,
        seeded: true,
        ...summary,
        revalidatedAt: new Date().toISOString(),
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        seeded: false,
        error:
          error instanceof Error
            ? `Database seed failed: ${error.message}`
            : "Database seed failed.",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
