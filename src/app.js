/**
 * Application controller.
 *
 * Wires together configuration, the active data provider, persistent storage
 * and the offline cache, and drives the DOM. It owns the single source of
 * truth (tracked cities, per-city forecast state, unit, favourites) and
 * re-renders the affected card whenever that state changes.
 *
 * Data flow for a city refresh:
 *   1. show a cached forecast immediately if one exists (instant paint);
 *   2. request a fresh forecast from the provider;
 *   3. on success cache and render it; on failure keep the cache but mark it
 *      stale, or show an error state if there was nothing cached.
 *
 * @module app
 */

import { CONFIG } from './config.js';
import { createProvider } from './providers/index.js';
import { CITIES } from './data/cities.js';
import { el, clear } from './lib/dom.js';
import { ForecastCache, isFresh } from './lib/cache.js';
import {
  createMemoryStorage,
  loadState,
  saveState,
  addCity,
  removeCity,
  toggleFavorite,
  sortByFavorite,
} from './lib/storage.js';
import { toggleUnit, unitSymbol } from './lib/units.js';
import { renderCityCard } from './components/cityCard.js';
import { createSearchBox } from './components/searchBox.js';

/**
 * @typedef {import('./lib/transform.js').GeoLocation} GeoLocation
 * @typedef {import('./components/cityCard.js').CardState} CardState
 */

/**
 * Resolve a durable Web Storage backend, degrading to in-memory if the browser
 * denies access (private mode, disabled storage).
 * @returns {import('./lib/storage.js').StorageLike}
 */
function resolveStorage() {
  try {
    const probe = '__wd_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return createMemoryStorage();
  }
}

/**
 * Bootstrap and mount the dashboard.
 *
 * @param {Object} refs DOM references the app renders into
 * @param {HTMLElement} refs.grid where city cards are appended
 * @param {HTMLElement} refs.searchMount where the search box mounts
 * @param {HTMLElement} refs.unitToggle the C/F toggle button
 * @param {HTMLElement} refs.emptyState the "no cities" placeholder
 * @param {HTMLElement} refs.banner a dismissible status banner
 * @param {HTMLElement} refs.providerBadge label showing the active provider
 * @returns {{ destroy: () => void }}
 */
export function createApp(refs) {
  const storage = resolveStorage();
  const cache = new ForecastCache(storage);

  const provider = createProvider(CONFIG, {
    onFallback: () => {
      showBanner('Live weather API is unreachable — showing bundled sample data.', 'warn');
    },
  });

  const persisted = loadState(storage);

  /** @type {{ cities: GeoLocation[], favorites: string[], unit: import('./lib/units.js').Unit }} */
  const state = {
    cities: persisted.cities.length ? persisted.cities : seedDefaults(),
    favorites: persisted.favorites,
    unit: persisted.cities.length ? persisted.unit : CONFIG.defaultUnit,
  };

  /** @type {Map<string, CardState>} */
  const cardStates = new Map();
  /** @type {Map<string, AbortController>} */
  const inflight = new Map();
  let bannerTimer;

  /**
   * Seed the default cities on first ever run.
   * @returns {GeoLocation[]}
   */
  function seedDefaults() {
    return CONFIG.defaultCities
      .map((name) => CITIES.find((c) => c.name === name))
      .filter((c) => Boolean(c));
  }

  function persist() {
    saveState(storage, { cities: state.cities, favorites: state.favorites, unit: state.unit });
  }

  /**
   * Show a transient status banner.
   * @param {string} message
   * @param {'info' | 'warn' | 'error'} [tone]
   */
  function showBanner(message, tone = 'info') {
    clearTimeout(bannerTimer);
    refs.banner.textContent = message;
    refs.banner.className = `banner is-${tone}`;
    refs.banner.hidden = false;
    bannerTimer = setTimeout(() => {
      refs.banner.hidden = true;
    }, 6000);
  }

  const handlers = {
    onRemove: removeCityById,
    onRefresh: (id) => loadCity(id, { force: true }),
    onToggleFavorite: toggleCityFavorite,
  };

  /**
   * Re-render a single card in place from its current CardState.
   * @param {string} id
   */
  function renderCard(id) {
    const cardState = cardStates.get(id);
    if (!cardState) return;
    const node = renderCityCard(cardState, {
      unit: state.unit,
      isFavorite: state.favorites.includes(id),
      now: Date.now(),
      handlers,
    });
    const existing = refs.grid.querySelector(`[data-city-id="${CSS.escape(id)}"]`);
    if (existing) {
      existing.replaceWith(node);
    } else {
      refs.grid.append(node);
    }
  }

  /**
   * Rebuild the whole grid in favourite-first order. Used on add/remove/unit
   * changes; per-city refreshes patch a single card instead.
   */
  function renderAll() {
    const ordered = sortByFavorite(state.cities, state.favorites);
    clear(refs.grid);
    refs.emptyState.hidden = ordered.length > 0;
    refs.grid.hidden = ordered.length === 0;
    for (const city of ordered) {
      if (!cardStates.has(city.id)) {
        cardStates.set(city.id, { location: city, status: 'loading' });
      }
      renderCard(city.id);
    }
  }

  /**
   * Fetch (or serve cached) forecast for one city and update its card.
   * @param {string} id
   * @param {{ force?: boolean }} [options]
   */
  async function loadCity(id, options = {}) {
    const city = state.cities.find((c) => c.id === id);
    if (!city) return;

    const cached = cache.get(id);
    const now = Date.now();

    if (cached && isFresh(cached, CONFIG.cacheTtlMs, now) && !options.force) {
      cardStates.set(id, { location: city, status: 'ready', forecast: cached.forecast, cachedAt: cached.cachedAt });
      renderCard(id);
      return;
    }

    // Paint cached data immediately (if any) while revalidating.
    if (cached) {
      cardStates.set(id, { location: city, status: 'ready', forecast: cached.forecast, cachedAt: cached.cachedAt });
    } else {
      cardStates.set(id, { location: city, status: 'loading' });
    }
    renderCard(id);

    inflight.get(id)?.abort();
    const controller = new AbortController();
    inflight.set(id, controller);

    try {
      const forecast = await provider.getForecast(city, controller.signal);
      const at = Date.now();
      cache.set(id, forecast, at);
      cardStates.set(id, { location: city, status: 'ready', forecast, cachedAt: at });
      renderCard(id);
    } catch (error) {
      if (error && /** @type {any} */ (error).name === 'AbortError') return;
      if (cached) {
        cardStates.set(id, {
          location: city,
          status: 'ready',
          forecast: cached.forecast,
          cachedAt: cached.cachedAt,
          stale: true,
        });
      } else {
        cardStates.set(id, { location: city, status: 'error', error: describeError(error) });
      }
      renderCard(id);
    } finally {
      inflight.delete(id);
    }
  }

  /**
   * @param {unknown} error
   * @returns {string}
   */
  function describeError(error) {
    const message = error instanceof Error ? error.message : String(error);
    return message.length > 120 ? 'Unable to load forecast for this city.' : message;
  }

  /**
   * Add a city from the search box.
   * @param {GeoLocation} location
   */
  function addNewCity(location) {
    const before = state.cities.length;
    state.cities = addCity(state.cities, location);
    if (state.cities.length === before) {
      showBanner(`${location.name} is already on your dashboard.`, 'info');
      return;
    }
    persist();
    if (!cardStates.has(location.id)) {
      cardStates.set(location.id, { location, status: 'loading' });
    }
    renderAll();
    loadCity(location.id, { force: true });
  }

  /**
   * @param {string} id
   */
  function removeCityById(id) {
    inflight.get(id)?.abort();
    inflight.delete(id);
    state.cities = removeCity(state.cities, id);
    state.favorites = state.favorites.filter((f) => f !== id);
    cardStates.delete(id);
    cache.delete(id);
    persist();
    renderAll();
  }

  /**
   * @param {string} id
   */
  function toggleCityFavorite(id) {
    state.favorites = toggleFavorite(state.favorites, id);
    persist();
    renderAll();
  }

  function updateUnitToggle() {
    const next = toggleUnit(state.unit);
    refs.unitToggle.textContent = `°${unitSymbol(state.unit)}`;
    refs.unitToggle.setAttribute('aria-label', `Switch to degrees ${unitSymbol(next)}`);
    refs.unitToggle.title = `Switch to °${unitSymbol(next)}`;
  }

  function onToggleUnit() {
    state.unit = toggleUnit(state.unit);
    persist();
    updateUnitToggle();
    renderAll();
  }

  // ---- mount ----
  const search = createSearchBox({ provider, onSelect: addNewCity });
  refs.searchMount.append(search.element);
  refs.providerBadge.textContent = provider.label;
  refs.unitToggle.addEventListener('click', onToggleUnit);

  updateUnitToggle();
  renderAll();
  for (const city of state.cities) {
    loadCity(city.id);
  }

  return {
    destroy() {
      for (const controller of inflight.values()) controller.abort();
      inflight.clear();
      refs.unitToggle.removeEventListener('click', onToggleUnit);
    },
  };
}
