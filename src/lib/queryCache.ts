interface CacheEntry<T> {
  data: T;
  at: number;
}

export interface QueryCacheSnapshot<T> {
  data: T;
  at: number;
}

const PREFIX = 'shinobicards.cache.';

/**
 * Tiny read-through cache for lists that should paint instantly on the next
 * visit. React Query then revalidates in the background, so stale data never
 * sticks around for long.
 */
export function readQueryCache<T>(key: string, maxAgeMs: number): QueryCacheSnapshot<T> | null {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (!raw) {
      return null;
    }
    const entry = JSON.parse(raw) as CacheEntry<T> | null;
    if (!entry || typeof entry.at !== 'number' || Date.now() - entry.at > maxAgeMs) {
      return null;
    }
    return { data: entry.data, at: entry.at };
  } catch {
    return null;
  }
}

export function writeQueryCache<T>(key: string, data: T): void {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify({ data, at: Date.now() }));
  } catch {
    // Quota or private mode: the in-memory cache still works.
  }
}
