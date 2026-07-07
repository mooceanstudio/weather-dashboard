/**
 * Application configuration.
 *
 * The single switch that decides where weather data comes from. Ship with
 * `provider: 'offline'` for a zero-dependency, network-free demo; flip it to
 * `'open-meteo'` to hit the live API. `fallbackToOffline` keeps the app usable
 * if the live API is unreachable (blocked network, offline device).
 *
 * @module config
 */

/**
 * @typedef {Object} AppConfig
 * @property {'offline' | 'open-meteo'} provider active data provider
 * @property {boolean} fallbackToOffline swap to offline if the live provider throws
 * @property {number} cacheTtlMs how long a cached forecast is considered fresh
 * @property {'celsius' | 'fahrenheit'} defaultUnit unit used on first run
 * @property {string[]} defaultCities cities seeded on first run (by name)
 */

/** @type {AppConfig} */
export const CONFIG = {
  provider: 'offline',
  fallbackToOffline: true,
  cacheTtlMs: 15 * 60 * 1000,
  defaultUnit: 'celsius',
  defaultCities: ['Berlin', 'Tokyo', 'New York'],
};
