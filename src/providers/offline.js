/**
 * Offline weather provider (default).
 *
 * Fully self-contained: geocodes against the bundled gazetteer and synthesises
 * deterministic forecasts. It exists so the dashboard is a complete, runnable
 * product even in an environment with no network access — the exact situation
 * this repository is designed to demo in.
 *
 * A small artificial latency makes the loading states visible and realistic.
 *
 * @module providers/offline
 */

import { searchCities } from '../data/cities.js';
import { synthesizeForecast } from '../lib/synth.js';
import { normaliseForecast } from '../lib/transform.js';

/**
 * @typedef {import('./types.js').WeatherProvider} WeatherProvider
 * @typedef {import('../lib/transform.js').GeoLocation} GeoLocation
 */

/**
 * Resolve after `ms`, rejecting early if the abort signal fires.
 *
 * @param {number} ms
 * @param {AbortSignal} [signal]
 * @returns {Promise<void>}
 */
function delay(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      },
      { once: true },
    );
  });
}

/**
 * Create the bundled offline provider.
 *
 * @param {{ latencyMs?: number, now?: () => Date }} [options]
 * @returns {WeatherProvider}
 */
export function createOfflineProvider(options = {}) {
  const { latencyMs = 320, now = () => new Date() } = options;

  return {
    id: 'offline',
    label: 'Offline (bundled sample data)',

    async geocode(query, signal) {
      await delay(latencyMs * 0.6, signal);
      return searchCities(query);
    },

    async getForecast(location, signal) {
      await delay(latencyMs, signal);
      const raw = synthesizeForecast(location, now());
      return normaliseForecast(raw, location);
    },
  };
}
