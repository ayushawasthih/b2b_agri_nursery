import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { NO_STORE_HEADERS, checkIpRateLimit } from "./rate-limit";

export const ADMIN_SESSION_COOKIE = "htn_admin_session";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export interface AdminAuthResult {
  ok: boolean;
  reason?: "UNCONFIGURED" | "MISSING_TOKEN" | "INVALID_TOKEN";
}

function sha256Buffer(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

function safeEqualString(a: string, b: string): boolean {
  return timingSafeEqual(sha256Buffer(a), sha256Buffer(b));
}

function getAdminSigningSecret(): string {
  return (
    process.env.ADMIN_SECRET_TOKEN?.trim() ||
    process.env.ADMIN_PASSWORD?.trim() ||
    ""
  );
}

export function isAdminConfigured(): boolean {
  return getAdminSigningSecret().length > 0;
}

function signSessionExpiry(expiresAtMs: number, secret: string): string {
  return createHmac("sha256", secret)
    .update(`htn-admin:${expiresAtMs}`, "utf8")
    .digest("hex");
}

export function createAdminSessionCookieValue(): {
  value: string;
  maxAgeSeconds: number;
} | null {
  const secret = getAdminSigningSecret();
  if (!secret) return null;

  const expiresAtMs = Date.now() + SESSION_TTL_MS;
  const sig = signSessionExpiry(expiresAtMs, secret);
  return {
    value: `${expiresAtMs}.${sig}`,
    maxAgeSeconds: Math.floor(SESSION_TTL_MS / 1000),
  };
}

function extractCookieValue(request: Request, name: string): string {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return "";

  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return "";
}

export function verifySessionCookieValue(rawCookie: string): boolean {
  const secret = getAdminSigningSecret();
  if (!secret || !rawCookie) return false;

  const dotIdx = rawCookie.indexOf(".");
  if (dotIdx <= 0) return false;

  const expStr = rawCookie.slice(0, dotIdx);
  const providedSig = rawCookie.slice(dotIdx + 1);
  const expiresAtMs = Number(expStr);
  if (!Number.isFinite(expiresAtMs) || Date.now() >= expiresAtMs) {
    return false;
  }

  const expectedSig = signSessionExpiry(expiresAtMs, secret);
  return safeEqualString(providedSig, expectedSig);
}

export function verifyLoginCredentials(
  username: string,
  password: string
): AdminAuthResult {
  const secretToken = process.env.ADMIN_SECRET_TOKEN?.trim() || "";
  const adminPassword = process.env.ADMIN_PASSWORD?.trim() || "";
  if (!secretToken && !adminPassword) {
    return { ok: false, reason: "UNCONFIGURED" };
  }

  const expectedUsername = process.env.ADMIN_USERNAME?.trim() || "admin";
  const cleanUser = username.trim();
  const cleanPass = password.trim();

  if (!cleanPass) {
    return { ok: false, reason: "MISSING_TOKEN" };
  }

  // If username is provided, it must match ADMIN_USERNAME (default: "admin")
  if (cleanUser && !safeEqualString(cleanUser, expectedUsername)) {
    return { ok: false, reason: "INVALID_TOKEN" };
  }

  const matchesToken =
    secretToken.length > 0 && safeEqualString(cleanPass, secretToken);
  const matchesPassword =
    adminPassword.length > 0 && safeEqualString(cleanPass, adminPassword);

  return matchesToken || matchesPassword
    ? { ok: true }
    : { ok: false, reason: "INVALID_TOKEN" };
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
  const secret = getAdminSigningSecret();
  if (!secret) {
    return { ok: false, reason: "UNCONFIGURED" };
  }

  const sessionCookie = extractCookieValue(request, ADMIN_SESSION_COOKIE);
  if (sessionCookie && verifySessionCookieValue(sessionCookie)) {
    return { ok: true };
  }

  const provided = extractAdminToken(request);
  if (!provided) {
    return { ok: false, reason: "MISSING_TOKEN" };
  }

  const tokenSecret = process.env.ADMIN_SECRET_TOKEN?.trim();
  if (tokenSecret && safeEqualString(provided, tokenSecret)) {
    return { ok: true };
  }

  return { ok: false, reason: "INVALID_TOKEN" };
}

export function recordFailedAdminAttempt(
  request: Request,
  reason?: AdminAuthResult["reason"]
): NextResponse {
  const rate = checkIpRateLimit("admin-auth-failed", request, {
    maxRequests: 5,
    windowMs: 15 * 60 * 1000,
    maxEntries: 1_000,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Too many failed admin authentication attempts. Try again later.",
      },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "Retry-After": String(rate.retryAfterSeconds),
        },
      }
    );
  }

  return NextResponse.json(
    {
      ok: false,
      error:
        reason === "UNCONFIGURED"
          ? "ADMIN_PASSWORD (or ADMIN_SECRET_TOKEN) is not configured on the server."
          : "Unauthorized: valid admin login required.",
    },
    { status: 401, headers: NO_STORE_HEADERS }
  );
}

/**
 * Verifies admin authentication (cookie session, x-admin-token, or Bearer)
 * and rate-limits failed attempts per IP (max 5 failed attempts per 15 min -> 429).
 */
export function requireAdminAuth(request: Request): NextResponse | null {
  const auth = verifyAdminToken(request);
  if (auth.ok) {
    return null;
  }
  return recordFailedAdminAttempt(request, auth.reason);
}
