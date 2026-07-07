/**
 * The pluggable data-provider contract.
 *
 * A provider is any object exposing two async methods. Swapping the offline
 * generator for the live Open-Meteo adapter is a one-line config change
 * because both honour this same interface. This file carries only the JSDoc
 * typedefs — there is no runtime code to keep the contract dependency-free.
 *
 * @module providers/types
 */

/**
 * @typedef {import('../lib/transform.js').GeoLocation} GeoLocation
 * @typedef {import('../lib/transform.js').Forecast} Forecast
 */

/**
 * @typedef {Object} WeatherProvider
 * @property {string} id short identifier, e.g. "offline" or "open-meteo"
 * @property {string} label human-readable name for the UI
 * @property {(query: string, signal?: AbortSignal) => Promise<GeoLocation[]>} geocode
 *   resolve a free-text query to candidate locations
 * @property {(location: GeoLocation, signal?: AbortSignal) => Promise<Forecast>} getForecast
 *   fetch and normalise the forecast for a location
 */

export {};
