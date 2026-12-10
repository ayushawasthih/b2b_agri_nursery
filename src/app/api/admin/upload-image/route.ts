import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { cultivars, db, isDatabaseConfigured } from "@/db";
import { requireAdminAuth } from "@/lib/admin-auth";
import { BATCHES_CACHE_TAG, getAdminCultivarsList } from "@/lib/catalog";
import {
  readLocalCatalogStore,
  writeLocalCatalogStore,
} from "@/lib/local-catalog-store";
import { NO_STORE_HEADERS } from "@/lib/rate-limit";

const MAX_WEBP_BYTES = 80 * 1024; // 80 KB strict AGENTS.md limit

function isValidWebpBuffer(buf: Buffer): boolean {
  if (buf.length < 16) return false;
  return (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  );
}

export async function POST(request: Request) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Request must be multipart/form-data." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const rawSlug = formData.get("slug");
  const slug = typeof rawSlug === "string" ? rawSlug.trim() : "";
  if (!/^[a-z0-9-]{2,120}$/.test(slug)) {
    return NextResponse.json(
      { ok: false, error: "Valid cultivar slug is required." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const { cultivars: catalog } = await getAdminCultivarsList();
  if (!catalog.some((c) => c.slug === slug)) {
    return NextResponse.json(
      { ok: false, error: `Unknown cultivar slug "${slug}".` },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  const fileEntry = formData.get("file");
  if (!(fileEntry instanceof File)) {
    return NextResponse.json(
      { ok: false, error: "Image file is required." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  if (fileEntry.size <= 0 || fileEntry.size > MAX_WEBP_BYTES) {
    return NextResponse.json(
      {
        ok: false,
        error: `Compressed WebP image must be <= 80 KB (received ${Math.ceil(fileEntry.size / 1024)} KB).`,
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const buffer = Buffer.from(await fileEntry.arrayBuffer());
  if (!isValidWebpBuffer(buffer)) {
    return NextResponse.json(
      {
        ok: false,
        error: "Invalid WebP binary header. Only compressed .webp images are allowed.",
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const targetDir = path.join(process.cwd(), "public", "images", "cultivars");
  const targetFile = path.join(targetDir, `${slug}.webp`);

  try {
    await mkdir(targetDir, { recursive: true });
    await writeFile(targetFile, buffer);
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? `Failed to save WebP image: ${error.message}`
            : "Failed to save WebP image.",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  const cacheBustedPath = `/images/cultivars/${slug}.webp?v=${Date.now()}`;
  let persistedToDb = false;

  if (isDatabaseConfigured()) {
    try {
      await db
        .update(cultivars)
        .set({ imagePath: cacheBustedPath })
        .where(eq(cultivars.slug, slug));
      persistedToDb = true;
    } catch (error) {
      console.warn(
        "[admin/upload-image] Saved WebP to disk, but MySQL imagePath update failed:",
        error instanceof Error ? error.message : String(error)
      );
    }
  } else {
    const store = readLocalCatalogStore();
    const idx = store.findIndex((c) => c.slug === slug);
    const existingItem = idx >= 0 ? store[idx] : undefined;
    if (existingItem) {
      store[idx] = { ...existingItem, imagePath: cacheBustedPath };
      writeLocalCatalogStore(store);
      persistedToDb = true;
    }
  }

  revalidateTag(BATCHES_CACHE_TAG);
  revalidatePath("/");
  revalidatePath("/proforma");
  revalidatePath("/dpr-vault");
  revalidatePath("/contract-farming");
  revalidatePath(`/catalog/${slug}`);
  revalidatePath("/catalog/[slug]", "page");

  return NextResponse.json(
    {
      ok: true,
      slug,
      imagePath: cacheBustedPath,
      bytes: buffer.length,
      persistedToDb,
      note: `Saved ${(buffer.length / 1024).toFixed(1)} KB WebP to public/images/cultivars/${slug}.webp and refreshed catalog cache.`,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
