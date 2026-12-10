import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/admin-auth";
import { BATCHES_CACHE_TAG } from "@/lib/catalog";
import { NO_STORE_HEADERS } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  let slug: string | undefined;
  try {
    const raw = await request.text();
    if (raw.trim().length > 0 && raw.length <= 4096) {
      const parsed = JSON.parse(raw) as { slug?: unknown };
      if (
        typeof parsed.slug === "string" &&
        /^[a-z0-9-]+$/.test(parsed.slug)
      ) {
        slug = parsed.slug;
      }
    }
  } catch {
    // Ignore optional body parse failures when triggering global tag revalidation
  }

  revalidateTag(BATCHES_CACHE_TAG);
  revalidatePath("/");
  revalidatePath("/proforma");
  revalidatePath("/dpr-vault");
  revalidatePath("/contract-farming");
  if (slug) {
    revalidatePath(`/catalog/${slug}`);
  }

  return NextResponse.json(
    {
      ok: true,
      revalidatedTag: BATCHES_CACHE_TAG,
      revalidatedSlug: slug ?? null,
      revalidatedAt: new Date().toISOString(),
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
