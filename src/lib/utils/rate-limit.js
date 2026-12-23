const GLOBAL_STORE_KEY = "__ptmRateLimitStore";

function getRateLimitMap() {
  if (!globalThis[GLOBAL_STORE_KEY]) {
    globalThis[GLOBAL_STORE_KEY] = new Map();
  }
  return globalThis[GLOBAL_STORE_KEY];
}

export class RateLimitError extends Error {
  /**
   * @param {string} message
   * @param {number} [retryAfterSeconds]
   */
  constructor(message, retryAfterSeconds = 60) {
    super(message);
    this.name = "RateLimitError";
    this.status = 429;
    this.code = "RATE_LIMITED";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

/**
 * Mengekstrak IP klien dari header proxy/request.
 * @param {Request} request
 * @returns {string}
 */
export function getClientIp(request) {
  if (!request?.headers) return "unknown";
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

/**
 * Memeriksa dan mencatat kuota permintaan berbasis sliding-window sederhana di memori.
 * Catatan: pada deployment serverless multi-instance, proteksi ini berjalan per instance hangat.
 * @param {object} options
 * @param {string} options.key
 * @param {number} [options.limit]
 * @param {number} [options.windowMs]
 */
export function checkRateLimit({ key, limit = 10, windowMs = 60_000 }) {
  const store = getRateLimitMap();
  const now = Date.now();

  if (store.size > 1000) {
    for (const [entryKey, entry] of store.entries()) {
      if (entry.resetAt <= now) {
        store.delete(entryKey);
      }
    }
  }

  const current = store.get(key);
  if (!current || current.resetAt <= now) {
    const nextEntry = { count: 1, resetAt: now + windowMs };
    store.set(key, nextEntry);
    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      retryAfterSeconds: Math.ceil(windowMs / 1000),
      resetAt: nextEntry.resetAt,
    };
  }

  current.count += 1;
  const retryAfterSeconds = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
  if (current.count > limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
      resetAt: current.resetAt,
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, limit - current.count),
    retryAfterSeconds,
    resetAt: current.resetAt,
  };
}

export function resetRateLimitStore() {
  globalThis[GLOBAL_STORE_KEY] = new Map();
}
