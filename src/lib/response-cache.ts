/**
 * Bounded, in-memory TTL response cache for read-heavy endpoints.
 * Safe for single-instance bursts and warm serverless containers.
 * Never store private secrets or unauthenticated PII in shared keys.
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const DEFAULT_MAX_ENTRIES = 10_000;

const globalCache = globalThis as unknown as {
  __roleloopResponseCache?: Map<string, CacheEntry<unknown>>;
  __roleloopCacheInFlight?: Map<string, Promise<unknown>>;
};

function getCacheMap(): Map<string, CacheEntry<unknown>> {
  if (!globalCache.__roleloopResponseCache) {
    globalCache.__roleloopResponseCache = new Map<string, CacheEntry<unknown>>();
  }
  return globalCache.__roleloopResponseCache;
}

function getInFlightMap(): Map<string, Promise<unknown>> {
  if (!globalCache.__roleloopCacheInFlight) {
    globalCache.__roleloopCacheInFlight = new Map<string, Promise<unknown>>();
  }
  return globalCache.__roleloopCacheInFlight;
}

export function getCachedValue<T>(key: string, nowMs = Date.now()): T | undefined {
  const map = getCacheMap();
  const entry = map.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= nowMs) {
    map.delete(key);
    return undefined;
  }
  return entry.value as T;
}

export function setCachedValue<T>(
  key: string,
  value: T,
  ttlMs: number,
  options?: { maxEntries?: number; nowMs?: number }
): void {
  if (ttlMs <= 0) return;
  const map = getCacheMap();
  const nowMs = options?.nowMs ?? Date.now();
  const maxEntries = options?.maxEntries ?? DEFAULT_MAX_ENTRIES;

  if (map.has(key)) {
    map.delete(key);
  }
  if (map.size >= maxEntries) {
    // Evict expired first, then oldest inserted key
    for (const [k, v] of map.entries()) {
      if (v.expiresAt <= nowMs) {
        map.delete(k);
      }
      if (map.size < maxEntries) break;
    }
    if (map.size >= maxEntries) {
      const oldestKey = map.keys().next().value;
      if (oldestKey !== undefined) {
        map.delete(oldestKey);
      }
    }
  }

  map.set(key, {
    value,
    expiresAt: nowMs + ttlMs,
  });
}

export function invalidateCachePrefix(prefix: string): void {
  const map = getCacheMap();
  for (const key of Array.from(map.keys())) {
    if (key.startsWith(prefix)) {
      map.delete(key);
    }
  }
}

/**
 * Single-flight cache loader: prevents cache stampedes by coalescing concurrent
 * misses on the same key into one loader execution.
 */
export async function getOrLoadCachedValue<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>
): Promise<T> {
  const hit = getCachedValue<T>(key);
  if (hit !== undefined) return hit;

  const inFlight = getInFlightMap();
  const existing = inFlight.get(key) as Promise<T> | undefined;
  if (existing) return existing;

  const pending = loader()
    .then((value) => {
      setCachedValue(key, value, ttlMs);
      return value;
    })
    .finally(() => {
      inFlight.delete(key);
    });
  inFlight.set(key, pending);
  return pending;
}

export function clearResponseCacheForTests(): void {
  globalCache.__roleloopResponseCache?.clear();
  globalCache.__roleloopCacheInFlight?.clear();
}
