/**
 * Forecast cache with time-to-live.
 *
 * Persists the last-known forecast for every tracked city to Web Storage so
 * the dashboard renders instantly on reload and keeps working with no network.
 * A stored entry carries the instant it was captured; the pure {@link isFresh}
 * helper decides whether it can be shown without a refetch.
 *
 * @module lib/cache
 */

/**
 * @typedef {import('./transform.js').Forecast} Forecast
 * @typedef {import('./storage.js').StorageLike} StorageLike
 */

/**
 * @typedef {Object} CacheEntry
 * @property {Forecast} forecast the cached forecast
 * @property {number} cachedAt epoch ms when the forecast was captured
 */

const CACHE_KEY = 'weather-dashboard.cache.v1';

/**
 * Wrap a forecast in a timestamped cache entry.
 *
 * @param {Forecast} forecast
 * @param {number} at epoch ms
 * @returns {CacheEntry}
 */
export function wrapEntry(forecast, at) {
  return { forecast, cachedAt: at };
}

/**
 * Decide whether a cache entry is still fresh.
 *
 * @param {CacheEntry | undefined | null} entry
 * @param {number} ttlMs allowed age in milliseconds
 * @param {number} now epoch ms of the current instant
 * @returns {boolean}
 */
export function isFresh(entry, ttlMs, now) {
  if (!entry || typeof entry.cachedAt !== 'number') {
    return false;
  }
  return now - entry.cachedAt <= ttlMs;
}

/**
 * Human-friendly relative age of a cache entry, e.g. "just now", "5 min ago".
 *
 * @param {number} cachedAt epoch ms
 * @param {number} now epoch ms
 * @returns {string}
 */
export function formatAge(cachedAt, now) {
  const seconds = Math.max(0, Math.round((now - cachedAt) / 1000));
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return `${days} d ago`;
}

/**
 * A thin, storage-backed key/value cache of forecast entries keyed by city id.
 */
export class ForecastCache {
  /**
   * @param {StorageLike} storage
   */
  constructor(storage) {
    /** @private */
    this.storage = storage;
    /** @private @type {Record<string, CacheEntry>} */
    this.entries = this.read();
  }

  /**
   * @private
   * @returns {Record<string, CacheEntry>}
   */
  read() {
    try {
      const raw = this.storage.getItem(CACHE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  /** @private */
  flush() {
    try {
      this.storage.setItem(CACHE_KEY, JSON.stringify(this.entries));
    } catch {
      /* storage full or unavailable — cache is best-effort */
    }
  }

  /**
   * @param {string} id
   * @returns {CacheEntry | undefined}
   */
  get(id) {
    return this.entries[id];
  }

  /**
   * @param {string} id
   * @param {Forecast} forecast
   * @param {number} at epoch ms
   */
  set(id, forecast, at) {
    this.entries[id] = wrapEntry(forecast, at);
    this.flush();
  }

  /**
   * @param {string} id
   */
  delete(id) {
    if (id in this.entries) {
      delete this.entries[id];
      this.flush();
    }
  }
}

export { CACHE_KEY };
