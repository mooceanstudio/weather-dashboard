/**
 * Persistence layer for favourite cities and user preferences.
 *
 * The store is written against a minimal Web Storage interface
 * (`getItem`/`setItem`/`removeItem`). In the browser this is `localStorage`;
 * in tests it is a tiny in-memory shim. Injecting the backend keeps every
 * function here pure with respect to globals and therefore unit-testable
 * under `node:test` without a DOM.
 *
 * @module lib/storage
 */

/**
 * @typedef {Object} StorageLike
 * @property {(key: string) => (string | null)} getItem
 * @property {(key: string, value: string) => void} setItem
 * @property {(key: string) => void} removeItem
 */

/**
 * @typedef {import('./transform.js').GeoLocation} GeoLocation
 */

/**
 * @typedef {Object} PersistedState
 * @property {GeoLocation[]} cities ordered list of tracked cities
 * @property {string[]} favorites ids of starred cities
 * @property {'celsius' | 'fahrenheit'} unit preferred display unit
 */

const STORAGE_KEY = 'weather-dashboard.state.v1';

/** @type {PersistedState} */
const DEFAULT_STATE = { cities: [], favorites: [], unit: 'celsius' };

/**
 * A no-op storage backend used when Web Storage is unavailable (e.g. private
 * mode throwing on access, or SSR). It intentionally forgets everything so the
 * app degrades to an in-memory session rather than crashing.
 *
 * @returns {StorageLike}
 */
export function createMemoryStorage() {
  /** @type {Map<string, string>} */
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => {
      map.set(key, String(value));
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

/**
 * Validate and coerce an unknown parsed value into a well-formed
 * {@link PersistedState}. Unknown or corrupt fields fall back to defaults so a
 * bad localStorage entry can never brick the dashboard.
 *
 * @param {unknown} value
 * @returns {PersistedState}
 */
export function coerceState(value) {
  if (!value || typeof value !== 'object') {
    return { ...DEFAULT_STATE };
  }
  const raw = /** @type {Record<string, unknown>} */ (value);
  const unit = raw.unit === 'fahrenheit' ? 'fahrenheit' : 'celsius';
  const cities = Array.isArray(raw.cities)
    ? raw.cities.filter(isValidCity).map(normaliseCity)
    : [];
  // De-duplicate by id while preserving insertion order.
  const seen = new Set();
  const unique = [];
  for (const city of cities) {
    if (!seen.has(city.id)) {
      seen.add(city.id);
      unique.push(city);
    }
  }
  // Favourites are only meaningful if they reference a tracked city.
  const favorites = Array.isArray(raw.favorites)
    ? [...new Set(raw.favorites.filter((id) => typeof id === 'string' && seen.has(id)))]
    : [];
  return { cities: unique, favorites, unit };
}

/**
 * @param {unknown} city
 * @returns {boolean}
 */
function isValidCity(city) {
  return (
    !!city &&
    typeof city === 'object' &&
    typeof (/** @type {any} */ (city).name) === 'string' &&
    Number.isFinite(Number(/** @type {any} */ (city).latitude)) &&
    Number.isFinite(Number(/** @type {any} */ (city).longitude))
  );
}

/**
 * @param {any} city
 * @returns {GeoLocation}
 */
function normaliseCity(city) {
  const latitude = Number(city.latitude);
  const longitude = Number(city.longitude);
  return {
    id: typeof city.id === 'string' && city.id ? city.id : `${latitude},${longitude}`,
    name: String(city.name),
    country: typeof city.country === 'string' ? city.country : '',
    latitude,
    longitude,
    timezone: typeof city.timezone === 'string' ? city.timezone : undefined,
  };
}

/**
 * Read and validate the persisted state from a storage backend.
 *
 * @param {StorageLike} storage
 * @returns {PersistedState}
 */
export function loadState(storage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_STATE };
    }
    return coerceState(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_STATE };
  }
}

/**
 * Persist state to a storage backend. Serialisation failures are swallowed so
 * a full or unavailable disk never interrupts the UI.
 *
 * @param {StorageLike} storage
 * @param {PersistedState} state
 * @returns {boolean} whether the write succeeded
 */
export function saveState(storage, state) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(coerceState(state)));
    return true;
  } catch {
    return false;
  }
}

/**
 * Return a new city list with `city` appended, unless a city with the same id
 * is already present (in which case the original list is returned unchanged).
 *
 * @param {GeoLocation[]} cities
 * @param {GeoLocation} city
 * @returns {GeoLocation[]}
 */
export function addCity(cities, city) {
  if (cities.some((c) => c.id === city.id)) {
    return cities;
  }
  return [...cities, city];
}

/**
 * Return a new city list with the city matching `id` removed.
 *
 * @param {GeoLocation[]} cities
 * @param {string} id
 * @returns {GeoLocation[]}
 */
export function removeCity(cities, id) {
  return cities.filter((c) => c.id !== id);
}

/**
 * Toggle an id's membership in a favourites list, returning a new array.
 *
 * @param {string[]} favorites
 * @param {string} id
 * @returns {string[]}
 */
export function toggleFavorite(favorites, id) {
  return favorites.includes(id) ? favorites.filter((f) => f !== id) : [...favorites, id];
}

/**
 * Order cities so favourites float to the top while otherwise preserving the
 * user's insertion order (a stable partition).
 *
 * @param {GeoLocation[]} cities
 * @param {string[]} favorites
 * @returns {GeoLocation[]}
 */
export function sortByFavorite(cities, favorites) {
  const fav = new Set(favorites);
  const starred = cities.filter((c) => fav.has(c.id));
  const rest = cities.filter((c) => !fav.has(c.id));
  return [...starred, ...rest];
}

export { STORAGE_KEY };
