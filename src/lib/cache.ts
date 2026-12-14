import dns from "node:dns";
import net from "node:net";

/**
 * Ensure Node 24 server fetches prefer IPv4 cleanly without Happy Eyeballs IPv6 stalls.
 */
try {
  dns.setDefaultResultOrder("ipv4first");
  if (typeof net.setDefaultAutoSelectFamily === "function") {
    net.setDefaultAutoSelectFamily(false);
  }
} catch {
  // Ignore in non-Node runtimes
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  staleUntil: number;
  fetchedAt: number;
}

interface AtlasCacheStore {
  entries: Map<string, CacheEntry<unknown>>;
  inflight: Map<string, Promise<unknown>>;
}

const MAX_CACHE_ENTRIES = 500;

const globalForCache = globalThis as typeof globalThis & {
  __GECKO_ATLAS_CACHE__?: AtlasCacheStore;
};

function getStore(): AtlasCacheStore {
  if (!globalForCache.__GECKO_ATLAS_CACHE__) {
    globalForCache.__GECKO_ATLAS_CACHE__ = {
      entries: new Map<string, CacheEntry<unknown>>(),
      inflight: new Map<string, Promise<unknown>>(),
    };
  }
  return globalForCache.__GECKO_ATLAS_CACHE__;
}

function pruneIfNeeded(store: AtlasCacheStore): void {
  if (store.entries.size <= MAX_CACHE_ENTRIES) return;
  const now = Date.now();
  for (const [key, entry] of store.entries) {
    if (entry.staleUntil < now) {
      store.entries.delete(key);
    }
    if (store.entries.size <= MAX_CACHE_ENTRIES) return;
  }
  // Evict oldest inserted entries if still above bound
  const overflow = store.entries.size - MAX_CACHE_ENTRIES;
  let removed = 0;
  for (const key of store.entries.keys()) {
    store.entries.delete(key);
    removed += 1;
    if (removed >= overflow) break;
  }
}

export interface CacheOptions {
  ttlMs: number;
  staleMs?: number;
}

/**
 * Bounded global singleton TTL cache with in-flight request coalescing
 * and stale-on-error serving (only previously live data, never mocks).
 */
export async function getOrSetCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  options: CacheOptions
): Promise<T> {
  const store = getStore();
  const now = Date.now();
  const existing = store.entries.get(key) as CacheEntry<T> | undefined;

  if (existing && existing.expiresAt > now) {
    return existing.value;
  }

  const pending = store.inflight.get(key) as Promise<T> | undefined;
  if (pending) {
    return pending;
  }

  const staleWindow = options.staleMs ?? Math.max(options.ttlMs * 6, 300_000);

  const run = (async (): Promise<T> => {
    try {
      const value = await fetcher();
      const finishedAt = Date.now();
      store.entries.set(key, {
        value,
        expiresAt: finishedAt + options.ttlMs,
        staleUntil: finishedAt + options.ttlMs + staleWindow,
        fetchedAt: finishedAt,
      });
      pruneIfNeeded(store);
      return value;
    } catch (err) {
      if (existing && existing.staleUntil > Date.now()) {
        return existing.value;
      }
      throw err;
    } finally {
      store.inflight.delete(key);
    }
  })();

  store.inflight.set(key, run);
  return run;
}

export function getCachedValue<T>(key: string): T | null {
  const store = getStore();
  const entry = store.entries.get(key) as CacheEntry<T> | undefined;
  if (!entry) return null;
  if (entry.staleUntil <= Date.now()) return null;
  return entry.value;
}

export function cacheHeaders(
  sMaxAgeSec = 60,
  staleWhileRevalidateSec = 120
): Record<string, string> {
  return {
    "Cache-Control": `public, s-maxage=${sMaxAgeSec}, stale-while-revalidate=${staleWhileRevalidateSec}`,
  };
}

export interface FetchRetryOptions {
  timeoutMs?: number;
  retries?: number;
  retryDelayMs?: number;
}

export async function fetchJsonWithRetry<T>(
  url: string,
  init: RequestInit = {},
  options: FetchRetryOptions = {}
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? 12_000;
  const retries = options.retries ?? 1;
  const retryDelayMs = options.retryDelayMs ?? 450;

  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const res = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      });

      if (res.status === 429 || res.status >= 500) {
        const text = await res.text().catch(() => "");
        lastError = new Error(`HTTP ${res.status}: ${text.slice(0, 160)}`);
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, retryDelayMs * (attempt + 1)));
          continue;
        }
        throw lastError;
      }

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(`HTTP ${res.status}: ${text.slice(0, 180)}`);
      }

      return (await res.json()) as T;
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, retryDelayMs * (attempt + 1)));
        continue;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Upstream JSON fetch failed");
}
