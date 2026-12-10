import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { verifyAdminToken } from "@/lib/admin-auth";
import { BATCHES_CACHE_TAG } from "@/lib/catalog";
import { seedCatalogToMysql } from "@/lib/db-seed";
import { NO_STORE_HEADERS } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const auth = verifyAdminToken(request);
  if (!auth.ok) {
    return NextResponse.json(
      {
        ok: false,
        error:
          auth.reason === "UNCONFIGURED"
            ? "ADMIN_SECRET_TOKEN is not configured on the server."
            : "Unauthorized: valid ADMIN_SECRET_TOKEN required.",
      },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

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
