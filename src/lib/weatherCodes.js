/**
 * WMO weather interpretation codes.
 *
 * Both the offline provider and the Open-Meteo adapter emit standard WMO codes,
 * so a single lookup table drives every human-readable label and glyph in the
 * UI. Reference: https://open-meteo.com/en/docs (WMO Weather interpretation).
 *
 * @module lib/weatherCodes
 */

/**
 * @typedef {Object} WeatherDescriptor
 * @property {string} label human-readable condition
 * @property {string} icon a single emoji glyph used as a lightweight icon
 * @property {'clear'|'cloud'|'fog'|'rain'|'snow'|'storm'} group coarse grouping
 */

/** @type {Record<number, WeatherDescriptor>} */
const CODES = {
  0: { label: 'Clear sky', icon: '☀️', group: 'clear' },
  1: { label: 'Mainly clear', icon: '🌤️', group: 'clear' },
  2: { label: 'Partly cloudy', icon: '⛅', group: 'cloud' },
  3: { label: 'Overcast', icon: '☁️', group: 'cloud' },
  45: { label: 'Fog', icon: '🌫️', group: 'fog' },
  48: { label: 'Depositing rime fog', icon: '🌫️', group: 'fog' },
  51: { label: 'Light drizzle', icon: '🌦️', group: 'rain' },
  53: { label: 'Moderate drizzle', icon: '🌦️', group: 'rain' },
  55: { label: 'Dense drizzle', icon: '🌧️', group: 'rain' },
  56: { label: 'Light freezing drizzle', icon: '🌧️', group: 'rain' },
  57: { label: 'Dense freezing drizzle', icon: '🌧️', group: 'rain' },
  61: { label: 'Slight rain', icon: '🌦️', group: 'rain' },
  63: { label: 'Moderate rain', icon: '🌧️', group: 'rain' },
  65: { label: 'Heavy rain', icon: '🌧️', group: 'rain' },
  66: { label: 'Light freezing rain', icon: '🌧️', group: 'rain' },
  67: { label: 'Heavy freezing rain', icon: '🌧️', group: 'rain' },
  71: { label: 'Slight snow', icon: '🌨️', group: 'snow' },
  73: { label: 'Moderate snow', icon: '🌨️', group: 'snow' },
  75: { label: 'Heavy snow', icon: '❄️', group: 'snow' },
  77: { label: 'Snow grains', icon: '🌨️', group: 'snow' },
  80: { label: 'Slight rain showers', icon: '🌦️', group: 'rain' },
  81: { label: 'Moderate rain showers', icon: '🌧️', group: 'rain' },
  82: { label: 'Violent rain showers', icon: '⛈️', group: 'storm' },
  85: { label: 'Slight snow showers', icon: '🌨️', group: 'snow' },
  86: { label: 'Heavy snow showers', icon: '❄️', group: 'snow' },
  95: { label: 'Thunderstorm', icon: '⛈️', group: 'storm' },
  96: { label: 'Thunderstorm with slight hail', icon: '⛈️', group: 'storm' },
  99: { label: 'Thunderstorm with heavy hail', icon: '⛈️', group: 'storm' },
};

/** @type {WeatherDescriptor} */
const UNKNOWN = { label: 'Unknown', icon: '❔', group: 'cloud' };

/**
 * Resolve a WMO weather code to its descriptor, falling back to a safe
 * "Unknown" descriptor for codes outside the table.
 *
 * @param {number} code WMO weather interpretation code
 * @returns {WeatherDescriptor}
 */
export function describeWeather(code) {
  return CODES[code] ?? UNKNOWN;
}
