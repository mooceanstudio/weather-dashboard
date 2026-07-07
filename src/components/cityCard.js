/**
 * City weather card component.
 *
 * Renders one tracked city in any of its lifecycle states — loading, error, or
 * ready — including current conditions, the trend chart and a multi-day strip.
 * All temperatures are formatted in the active unit at render time.
 *
 * @module components/cityCard
 */

import { el } from '../lib/dom.js';
import { formatTemperature } from '../lib/units.js';
import { describeWeather } from '../lib/weatherCodes.js';
import { formatAge } from '../lib/cache.js';
import { renderChart } from './chart.js';

/**
 * @typedef {import('../lib/transform.js').GeoLocation} GeoLocation
 * @typedef {import('../lib/transform.js').Forecast} Forecast
 * @typedef {import('../lib/units.js').Unit} Unit
 */

/**
 * @typedef {Object} CardState
 * @property {GeoLocation} location
 * @property {'loading' | 'ready' | 'error'} status
 * @property {Forecast} [forecast]
 * @property {string} [error]
 * @property {number} [cachedAt] epoch ms if the data came from cache
 * @property {boolean} [stale] whether the shown data is a stale cache fallback
 */

/**
 * @typedef {Object} CardHandlers
 * @property {(id: string) => void} onRemove
 * @property {(id: string) => void} onRefresh
 * @property {(id: string) => void} onToggleFavorite
 */

/**
 * Weekday abbreviation for an ISO date string, timezone-safe.
 * @param {string} isoDate YYYY-MM-DD
 * @returns {string}
 */
function weekday(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getUTCDay()];
}

/**
 * Build the header shared by every card state.
 *
 * @param {CardState} state
 * @param {boolean} isFavorite
 * @param {CardHandlers} handlers
 * @returns {HTMLElement}
 */
function buildHeader(state, isFavorite, handlers) {
  const { location } = state;
  const title = el('div', { class: 'card-title' }, [
    el('h2', { class: 'card-city', text: location.name }),
    el('span', { class: 'card-country', text: location.country || '' }),
  ]);

  const favBtn = el('button', {
    class: ['icon-btn', 'fav-btn', isFavorite ? 'is-active' : ''],
    type: 'button',
    title: isFavorite ? 'Remove from favourites' : 'Add to favourites',
    'aria-pressed': String(isFavorite),
    'aria-label': 'Toggle favourite',
    onClick: () => handlers.onToggleFavorite(location.id),
    text: isFavorite ? '★' : '☆',
  });

  const refreshBtn = el('button', {
    class: ['icon-btn', 'refresh-btn'],
    type: 'button',
    title: 'Refresh',
    'aria-label': 'Refresh forecast',
    onClick: () => handlers.onRefresh(location.id),
    text: '⟳',
  });

  const removeBtn = el('button', {
    class: ['icon-btn', 'remove-btn'],
    type: 'button',
    title: 'Remove city',
    'aria-label': 'Remove city',
    onClick: () => handlers.onRemove(location.id),
    text: '✕',
  });

  return el('header', { class: 'card-header' }, [
    title,
    el('div', { class: 'card-actions' }, [favBtn, refreshBtn, removeBtn]),
  ]);
}

/**
 * Loading skeleton body.
 * @returns {HTMLElement}
 */
function buildLoading() {
  return el('div', { class: 'card-body card-loading', 'aria-busy': 'true' }, [
    el('div', { class: 'skeleton skeleton-temp' }),
    el('div', { class: 'skeleton skeleton-line' }),
    el('div', { class: 'skeleton skeleton-chart' }),
    el('span', { class: 'visually-hidden', text: 'Loading forecast…' }),
  ]);
}

/**
 * Error body with retry.
 * @param {CardState} state
 * @param {CardHandlers} handlers
 * @returns {HTMLElement}
 */
function buildError(state, handlers) {
  return el('div', { class: 'card-body card-error', role: 'alert' }, [
    el('div', { class: 'error-icon', text: '⚠️' }),
    el('p', { class: 'error-message', text: state.error || 'Could not load this city.' }),
    el('button', {
      class: ['btn', 'btn-retry'],
      type: 'button',
      text: 'Try again',
      onClick: () => handlers.onRefresh(state.location.id),
    }),
  ]);
}

/**
 * Ready body: current conditions + chart + daily strip.
 *
 * @param {CardState} state
 * @param {Unit} unit
 * @param {number} now epoch ms used to render cache age
 * @returns {HTMLElement}
 */
function buildReady(state, unit, now) {
  const forecast = /** @type {Forecast} */ (state.forecast);
  const { current } = forecast;
  const desc = describeWeather(current.weatherCode);

  const primary = el('div', { class: 'current-primary' }, [
    el('span', { class: 'current-icon', text: desc.icon, 'aria-hidden': 'true' }),
    el('div', {}, [
      el('div', { class: 'current-temp', text: formatTemperature(current.temperature, unit) }),
      el('div', { class: 'current-desc', text: desc.label }),
    ]),
  ]);

  const stats = el('dl', { class: 'current-stats' }, [
    el('div', { class: 'stat' }, [
      el('dt', { text: 'Feels like' }),
      el('dd', { text: formatTemperature(current.apparentTemperature, unit) }),
    ]),
    el('div', { class: 'stat' }, [
      el('dt', { text: 'Humidity' }),
      el('dd', { text: `${Math.round(current.humidity)}%` }),
    ]),
    el('div', { class: 'stat' }, [
      el('dt', { text: 'Wind' }),
      el('dd', { text: `${Math.round(current.windSpeed)} km/h` }),
    ]),
  ]);

  const chart = renderChart(forecast.hourly, unit, `grad-${state.location.id.replace(/[^a-z0-9]/gi, '')}`);

  const daily = el(
    'ul',
    { class: 'daily-strip', 'aria-label': 'Multi-day outlook' },
    forecast.daily.slice(0, 6).map((day, i) => {
      const dDesc = describeWeather(day.weatherCode);
      return el('li', { class: 'daily-item' }, [
        el('span', { class: 'daily-day', text: i === 0 ? 'Today' : weekday(day.date) }),
        el('span', { class: 'daily-icon', text: dDesc.icon, title: dDesc.label, 'aria-label': dDesc.label }),
        el('span', { class: 'daily-max', text: formatTemperature(day.max, unit, { withUnit: false }) }),
        el('span', { class: 'daily-min', text: formatTemperature(day.min, unit, { withUnit: false }) }),
      ]);
    }),
  );

  const children = [primary, stats, chart, daily];

  if (state.stale && typeof state.cachedAt === 'number') {
    children.push(
      el('p', {
        class: 'cache-notice',
        text: `Showing cached data from ${formatAge(state.cachedAt, now)} — live refresh failed.`,
      }),
    );
  } else if (typeof state.cachedAt === 'number') {
    children.push(el('p', { class: 'cache-notice cache-fresh', text: `Updated ${formatAge(state.cachedAt, now)}` }));
  }

  return el('div', { class: 'card-body' }, children);
}

/**
 * Render a full city card for the given state.
 *
 * @param {CardState} state
 * @param {Object} options
 * @param {Unit} options.unit
 * @param {boolean} options.isFavorite
 * @param {number} options.now epoch ms
 * @param {CardHandlers} options.handlers
 * @returns {HTMLElement}
 */
export function renderCityCard(state, { unit, isFavorite, now, handlers }) {
  const card = el('article', {
    class: ['city-card', `is-${state.status}`, isFavorite ? 'is-favorite' : ''],
    dataset: { cityId: state.location.id },
  });

  card.append(buildHeader(state, isFavorite, handlers));

  if (state.status === 'loading') {
    card.append(buildLoading());
  } else if (state.status === 'error') {
    card.append(buildError(state, handlers));
  } else {
    card.append(buildReady(state, unit, now));
  }

  return card;
}
