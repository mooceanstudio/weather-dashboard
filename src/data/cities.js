/**
 * Bundled city gazetteer for the offline provider.
 *
 * A compact, hand-curated set of well-known cities spread across latitudes and
 * climates so the offline demo shows meaningful variety (a polar city reads
 * colder than a tropical one). The live Open-Meteo adapter replaces this with
 * the real geocoding endpoint.
 *
 * @module data/cities
 */

/**
 * @typedef {import('../lib/transform.js').GeoLocation} GeoLocation
 */

/** @type {ReadonlyArray<GeoLocation>} */
export const CITIES = Object.freeze([
  { id: '52.52,13.405', name: 'Berlin', country: 'Germany', latitude: 52.52, longitude: 13.405, timezone: 'Europe/Berlin' },
  { id: '51.5074,-0.1278', name: 'London', country: 'United Kingdom', latitude: 51.5074, longitude: -0.1278, timezone: 'Europe/London' },
  { id: '48.8566,2.3522', name: 'Paris', country: 'France', latitude: 48.8566, longitude: 2.3522, timezone: 'Europe/Paris' },
  { id: '40.7128,-74.006', name: 'New York', country: 'United States', latitude: 40.7128, longitude: -74.006, timezone: 'America/New_York' },
  { id: '34.0522,-118.2437', name: 'Los Angeles', country: 'United States', latitude: 34.0522, longitude: -118.2437, timezone: 'America/Los_Angeles' },
  { id: '35.6762,139.6503', name: 'Tokyo', country: 'Japan', latitude: 35.6762, longitude: 139.6503, timezone: 'Asia/Tokyo' },
  { id: '1.3521,103.8198', name: 'Singapore', country: 'Singapore', latitude: 1.3521, longitude: 103.8198, timezone: 'Asia/Singapore' },
  { id: '-33.8688,151.2093', name: 'Sydney', country: 'Australia', latitude: -33.8688, longitude: 151.2093, timezone: 'Australia/Sydney' },
  { id: '-33.9249,18.4241', name: 'Cape Town', country: 'South Africa', latitude: -33.9249, longitude: 18.4241, timezone: 'Africa/Johannesburg' },
  { id: '55.7558,37.6173', name: 'Moscow', country: 'Russia', latitude: 55.7558, longitude: 37.6173, timezone: 'Europe/Moscow' },
  { id: '19.4326,-99.1332', name: 'Mexico City', country: 'Mexico', latitude: 19.4326, longitude: -99.1332, timezone: 'America/Mexico_City' },
  { id: '-23.5505,-46.6333', name: 'São Paulo', country: 'Brazil', latitude: -23.5505, longitude: -46.6333, timezone: 'America/Sao_Paulo' },
  { id: '28.6139,77.209', name: 'New Delhi', country: 'India', latitude: 28.6139, longitude: 77.209, timezone: 'Asia/Kolkata' },
  { id: '30.0444,31.2357', name: 'Cairo', country: 'Egypt', latitude: 30.0444, longitude: 31.2357, timezone: 'Africa/Cairo' },
  { id: '25.2048,55.2708', name: 'Dubai', country: 'United Arab Emirates', latitude: 25.2048, longitude: 55.2708, timezone: 'Asia/Dubai' },
  { id: '64.1466,-21.9426', name: 'Reykjavík', country: 'Iceland', latitude: 64.1466, longitude: -21.9426, timezone: 'Atlantic/Reykjavik' },
  { id: '1.2921,36.8219', name: 'Nairobi', country: 'Kenya', latitude: 1.2921, longitude: 36.8219, timezone: 'Africa/Nairobi' },
  { id: '43.6532,-79.3832', name: 'Toronto', country: 'Canada', latitude: 43.6532, longitude: -79.3832, timezone: 'America/Toronto' },
  { id: '41.0082,28.9784', name: 'Istanbul', country: 'Turkey', latitude: 41.0082, longitude: 28.9784, timezone: 'Europe/Istanbul' },
  { id: '-34.6037,-58.3816', name: 'Buenos Aires', country: 'Argentina', latitude: -34.6037, longitude: -58.3816, timezone: 'America/Argentina/Buenos_Aires' },
]);

/**
 * Case-insensitive prefix/substring search over the bundled gazetteer.
 *
 * @param {string} query
 * @param {number} [limit]
 * @returns {GeoLocation[]}
 */
export function searchCities(query, limit = 6) {
  const term = query.trim().toLowerCase();
  if (!term) {
    return [];
  }
  const starts = [];
  const contains = [];
  for (const city of CITIES) {
    const name = city.name.toLowerCase();
    if (name.startsWith(term)) {
      starts.push(city);
    } else if (name.includes(term) || city.country.toLowerCase().includes(term)) {
      contains.push(city);
    }
  }
  return [...starts, ...contains].slice(0, limit);
}
