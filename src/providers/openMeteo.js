/**
 * Live Open-Meteo provider (documented real adapter).
 *
 * Open-Meteo is a free, key-less weather API. This adapter speaks its
 * geocoding and forecast endpoints and reuses the exact same
 * {@link normaliseForecast} transform as the offline provider, so the UI is
 * byte-for-byte identical regardless of the data source.
 *
 * Enable it by setting `provider: 'open-meteo'` in {@link module:config}. If
 * the network is blocked the app falls back to the offline provider (see
 * providers/index.js), so nothing breaks in a sandboxed environment.
 *
 * API docs: https://open-meteo.com/en/docs
 *
 * @module providers/openMeteo
 */

import { normaliseForecast } from '../lib/transform.js';

/**
 * @typedef {import('./types.js').WeatherProvider} WeatherProvider
 * @typedef {import('../lib/transform.js').GeoLocation} GeoLocation
 */

const GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';

const CURRENT_FIELDS = [
  'temperature_2m',
  'apparent_temperature',
  'relative_humidity_2m',
  'wind_speed_10m',
  'weather_code',
  'is_day',
];
const HOURLY_FIELDS = ['temperature_2m', 'apparent_temperature', 'relative_humidity_2m', 'wind_speed_10m', 'weather_code'];
const DAILY_FIELDS = ['temperature_2m_min', 'temperature_2m_max', 'weather_code'];

/**
 * Map an Open-Meteo geocoding result into our {@link GeoLocation} shape.
 *
 * @param {any} result
 * @returns {GeoLocation}
 */
export function mapGeocodingResult(result) {
  return {
    id: `${result.latitude},${result.longitude}`,
    name: result.name,
    country: result.country ?? result.country_code ?? '',
    latitude: result.latitude,
    longitude: result.longitude,
    timezone: result.timezone,
  };
}

/**
 * Perform a JSON GET, honouring an abort signal and surfacing HTTP errors.
 *
 * @param {typeof fetch} doFetch the fetch implementation to use
 * @param {string} url
 * @param {AbortSignal} [signal]
 * @returns {Promise<any>}
 */
async function getJson(doFetch, url, signal) {
  const response = await doFetch(url, { signal, headers: { accept: 'application/json' } });
  if (!response.ok) {
    throw new Error(`Open-Meteo request failed: ${response.status} ${response.statusText}`);
  }
  return response.json();
}

/**
 * Create the live Open-Meteo provider.
 *
 * @param {{ fetchImpl?: typeof fetch }} [options] inject a fetch for testing
 * @returns {WeatherProvider}
 */
export function createOpenMeteoProvider(options = {}) {
  // Allow a custom fetch (tests / SSR); default to the global. Bind to
  // globalThis so the browser's native fetch keeps its receiver.
  const doFetch = options.fetchImpl ?? (typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : undefined);
  if (typeof doFetch !== 'function') {
    throw new Error('Open-Meteo provider requires a fetch implementation');
  }

  return {
    id: 'open-meteo',
    label: 'Open-Meteo (live API)',

    async geocode(query, signal) {
      const params = new URLSearchParams({ name: query, count: '6', language: 'en', format: 'json' });
      const data = await getJson(doFetch, `${GEO_URL}?${params}`, signal);
      return Array.isArray(data.results) ? data.results.map(mapGeocodingResult) : [];
    },

    async getForecast(location, signal) {
      const params = new URLSearchParams({
        latitude: String(location.latitude),
        longitude: String(location.longitude),
        current: CURRENT_FIELDS.join(','),
        hourly: HOURLY_FIELDS.join(','),
        daily: DAILY_FIELDS.join(','),
        timezone: 'auto',
        forecast_days: '7',
      });
      const raw = await getJson(doFetch, `${FORECAST_URL}?${params}`, signal);
      return normaliseForecast(raw, location);
    },
  };
}
