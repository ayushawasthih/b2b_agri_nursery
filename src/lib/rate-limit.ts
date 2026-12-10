export const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
} as const;

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

declare global {
  // eslint-disable-next-line no-var
  var __htnRateLimitStores:
    | Map<string, Map<string, RateLimitBucket>>
    | undefined;
}

export interface RateLimitOptions {
  maxRequests: number;
  windowMs: number;
  maxEntries?: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSeconds: number;
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "local";
}

function getNamespaceStore(namespace: string): Map<string, RateLimitBucket> {
  if (!globalThis.__htnRateLimitStores) {
    globalThis.__htnRateLimitStores = new Map();
  }
  let store = globalThis.__htnRateLimitStores.get(namespace);
  if (!store) {
    store = new Map();
    globalThis.__htnRateLimitStores.set(namespace, store);
  }
  return store;
}

/**
 * Bounded in-memory IP rate limiter safe for 2 GB RAM workers:
 * prunes expired entries and evicts oldest keys if size reaches maxEntries (1,000).
 */
export function checkIpRateLimit(
  namespace: string,
  request: Request,
  options: RateLimitOptions
): RateLimitDecision {
  const { maxRequests, windowMs, maxEntries = 1_000 } = options;
  const store = getNamespaceStore(namespace);
  const ip = getClientIp(request);
  const now = Date.now();

  for (const [key, entry] of store.entries()) {
    if (entry.resetAt <= now) {
      store.delete(key);
    }
  }

  const existing = store.get(ip);
  if (!existing) {
    while (store.size >= maxEntries) {
      const oldestKey = store.keys().next().value;
      if (oldestKey === undefined) break;
      store.delete(oldestKey);
    }
    store.set(ip, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (existing.count >= maxRequests) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((existing.resetAt - now) / 1000)
    );
    return { allowed: false, retryAfterSeconds };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

export type BoundedJsonResult =
  | { ok: true; data: unknown }
  | { ok: false; status: number; error: string };

export async function readBoundedJsonBody(
  request: Request,
  maxBytes = 32_768
): Promise<BoundedJsonResult> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      return {
        ok: false,
        status: 413,
        error: `Request payload exceeds ${Math.round(maxBytes / 1024)} KB limit.`,
      };
    }
  }

  let rawBodyText: string;
  try {
    rawBodyText = await request.text();
  } catch {
    return { ok: false, status: 400, error: "Failed to read request body." };
  }

  if (Buffer.byteLength(rawBodyText, "utf8") > maxBytes) {
    return {
      ok: false,
      status: 413,
      error: `Request payload exceeds ${Math.round(maxBytes / 1024)} KB limit.`,
    };
  }

  try {
    return { ok: true, data: JSON.parse(rawBodyText) };
  } catch {
    return { ok: false, status: 400, error: "Request body must be valid JSON." };
  }
}
