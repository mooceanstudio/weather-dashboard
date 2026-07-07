/**
 * Provider factory and resilient wrapper.
 *
 * Resolves the configured provider and, when `fallbackToOffline` is enabled,
 * wraps the live provider so that any network failure transparently degrades
 * to the bundled offline provider. This is what lets the same build run
 * unchanged on a fully sandboxed machine and against the real API.
 *
 * @module providers/index
 */

import { createOfflineProvider } from './offline.js';
import { createOpenMeteoProvider } from './openMeteo.js';

/**
 * @typedef {import('./types.js').WeatherProvider} WeatherProvider
 * @typedef {import('../config.js').AppConfig} AppConfig
 */

/**
 * True when an error is a deliberate cancellation rather than a real failure.
 * @param {unknown} error
 * @returns {boolean}
 */
function isAbort(error) {
  return !!error && typeof error === 'object' && /** @type {any} */ (error).name === 'AbortError';
}

/**
 * Wrap a primary provider so failures (but never aborts) fall back to a
 * secondary provider. The wrapper reports which provider actually served the
 * data via {@link WeatherProvider#id} staying that of the primary, while the
 * `onFallback` hook lets the UI surface a non-blocking notice.
 *
 * @param {WeatherProvider} primary
 * @param {WeatherProvider} secondary
 * @param {(error: Error) => void} [onFallback]
 * @returns {WeatherProvider}
 */
export function withFallback(primary, secondary, onFallback) {
  /**
   * @template T
   * @param {() => Promise<T>} run
   * @param {() => Promise<T>} recover
   * @returns {Promise<T>}
   */
  const guard = async (run, recover) => {
    try {
      return await run();
    } catch (error) {
      if (isAbort(error)) {
        throw error;
      }
      onFallback?.(/** @type {Error} */ (error));
      return recover();
    }
  };

  return {
    id: primary.id,
    label: primary.label,
    geocode: (query, signal) =>
      guard(() => primary.geocode(query, signal), () => secondary.geocode(query, signal)),
    getForecast: (location, signal) =>
      guard(() => primary.getForecast(location, signal), () => secondary.getForecast(location, signal)),
  };
}

/**
 * Build the active provider from configuration.
 *
 * @param {AppConfig} config
 * @param {{ onFallback?: (error: Error) => void }} [hooks]
 * @returns {WeatherProvider}
 */
export function createProvider(config, hooks = {}) {
  const offline = createOfflineProvider();
  if (config.provider !== 'open-meteo') {
    return offline;
  }
  const live = createOpenMeteoProvider();
  return config.fallbackToOffline ? withFallback(live, offline, hooks.onFallback) : live;
}
