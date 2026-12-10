import { createHash, timingSafeEqual } from "node:crypto";

export interface AdminAuthResult {
  ok: boolean;
  reason?: "UNCONFIGURED" | "MISSING_TOKEN" | "INVALID_TOKEN";
}

function sha256Buffer(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

export function extractAdminToken(request: Request): string {
  const headerToken = request.headers.get("x-admin-token")?.trim();
  if (headerToken) return headerToken;

  const authHeader = request.headers.get("authorization")?.trim();
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }

  return "";
}

export function verifyAdminToken(request: Request): AdminAuthResult {
  const expected = process.env.ADMIN_SECRET_TOKEN?.trim();
  if (!expected) {
    return { ok: false, reason: "UNCONFIGURED" };
  }

  const provided = extractAdminToken(request);
  if (!provided) {
    return { ok: false, reason: "MISSING_TOKEN" };
  }

  const matches = timingSafeEqual(
    sha256Buffer(provided),
    sha256Buffer(expected)
  );
  return matches ? { ok: true } : { ok: false, reason: "INVALID_TOKEN" };
}
