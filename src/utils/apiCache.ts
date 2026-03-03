/**
 * Local file-based cache for Gemini API responses.
 *
 * Cache key = SHA-256 hash of the CSV content (deterministic — same file
 * always hits the same cache entry).  Responses are stored as JSON files
 * inside `.cache/gemini/` at the project root.
 *
 * The cache is used only when `NODE_ENV !== 'production'` so it never
 * affects real deployments.
 */

import { createHash } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

const CACHE_DIR = join(process.cwd(), '.cache', 'gemini');

/** Ensure the cache directory exists. */
function ensureCacheDir(): void {
  if (!existsSync(CACHE_DIR)) {
    mkdirSync(CACHE_DIR, { recursive: true });
  }
}

/** Derive a cache key from the raw CSV content + an optional namespace. */
export function cacheKey(csvContent: string, namespace = 'analysis'): string {
  const hash = createHash('sha256').update(csvContent).digest('hex').slice(0, 16);
  return `${namespace}_${hash}`;
}

/** Return the file path for a given key. */
function cachePath(key: string): string {
  return join(CACHE_DIR, `${key}.json`);
}

/**
 * Look up a cached Gemini response.
 * Returns the parsed JSON object, or `null` if no cache entry exists.
 */
export function getCached(key: string): any | null {
  try {
    const p = cachePath(key);
    if (existsSync(p)) {
      const raw = readFileSync(p, 'utf-8');
      console.log(`💾 Cache HIT: ${key}`);
      return JSON.parse(raw);
    }
  } catch (err) {
    console.warn('⚠️  Cache read error:', err);
  }
  console.log(`💾 Cache MISS: ${key}`);
  return null;
}

/**
 * Write a Gemini response to the cache.
 */
export function setCache(key: string, data: any): void {
  try {
    ensureCacheDir();
    writeFileSync(cachePath(key), JSON.stringify(data, null, 2), 'utf-8');
    console.log(`💾 Cache WRITE: ${key}`);
  } catch (err) {
    console.warn('⚠️  Cache write error:', err);
  }
}

/**
 * Convenience wrapper: check cache first, call `fn` on miss, cache the result.
 */
export async function withCache<T>(
  csvContent: string,
  namespace: string,
  fn: () => Promise<T>
): Promise<T> {
  const key = cacheKey(csvContent, namespace);
  const cached = getCached(key);
  if (cached !== null) return cached as T;

  const result = await fn();
  if (result !== null && result !== undefined) {
    setCache(key, result);
  }
  return result;
}
