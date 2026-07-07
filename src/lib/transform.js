/**
 * Provider response normalisation.
 *
 * Every data provider (the bundled offline generator and the live Open-Meteo
 * adapter) emits data in the Open-Meteo JSON envelope. This module is the one
 * place that translates that envelope into the application's canonical model,
 * so the rest of the UI never has to know which provider produced the data.
 *
 * Keeping this transform pure — no I/O, no clock, no DOM — is what makes it
 * cheap to unit test and impossible to break with a network change.
 *
 * @module lib/transform
 */

/**
 * @typedef {Object} GeoLocation
 * @property {string} id stable identifier ("lat,lon" rounded)
 * @property {string} name display name, e.g. "Berlin"
 * @property {string} country ISO country name or code
 * @property {number} latitude
 * @property {number} longitude
 * @property {string} [timezone]
 */

/**
 * @typedef {Object} CurrentConditions
 * @property {string} time ISO timestamp for the observation
 * @property {number} temperature degrees Celsius (canonical)
 * @property {number} apparentTemperature degrees Celsius (canonical)
 * @property {number} weatherCode WMO code
 * @property {number} windSpeed km/h
 * @property {number} humidity relative humidity percent
 * @property {boolean} isDay whether it is daytime at the location
 */

/**
 * @typedef {Object} HourlyPoint
 * @property {string} time ISO timestamp
 * @property {number} temperature degrees Celsius (canonical)
 */

/**
 * @typedef {Object} DailyPoint
 * @property {string} date ISO date (YYYY-MM-DD)
 * @property {number} min minimum temperature, Celsius
 * @property {number} max maximum temperature, Celsius
 * @property {number} weatherCode WMO code
 */

/**
 * @typedef {Object} Forecast
 * @property {GeoLocation} location
 * @property {CurrentConditions} current
 * @property {HourlyPoint[]} hourly next-24h series used by the trend chart
 * @property {DailyPoint[]} daily multi-day summary
 */

/**
 * Round a coordinate to four decimals (~11 m) to build a stable location id.
 *
 * @param {number} value
 * @returns {number}
 */
function roundCoord(value) {
  return Math.round(value * 1e4) / 1e4;
}

/**
 * Build the stable, provider-independent identifier for a location.
 *
 * @param {number} latitude
 * @param {number} longitude
 * @returns {string}
 */
export function locationId(latitude, longitude) {
  return `${roundCoord(latitude)},${roundCoord(longitude)}`;
}

/**
 * Take the first `count` hourly readings at or after `fromIso`. Providers may
 * return a full multi-day hourly array; the trend chart only wants the next
 * slice starting from the current hour.
 *
 * @param {{ time: string[], temperature_2m: number[] }} hourly
 * @param {string} fromIso lower bound (inclusive) ISO timestamp
 * @param {number} count maximum number of points to return
 * @returns {HourlyPoint[]}
 */
export function sliceHourly(hourly, fromIso, count) {
  if (!hourly || !Array.isArray(hourly.time)) {
    return [];
  }
  const points = [];
  for (let i = 0; i < hourly.time.length; i += 1) {
    if (hourly.time[i] >= fromIso) {
      points.push({
        time: hourly.time[i],
        temperature: hourly.temperature_2m[i],
      });
      if (points.length >= count) {
        break;
      }
    }
  }
  return points;
}

/**
 * Normalise a raw Open-Meteo-shaped forecast envelope into the canonical
 * {@link Forecast} model.
 *
 * @param {Object} raw the provider response
 * @param {GeoLocation} location the resolved location the request was made for
 * @returns {Forecast}
 * @throws {Error} if the payload is missing the required `current` block
 */
export function normaliseForecast(raw, location) {
  if (!raw || typeof raw !== 'object' || !raw.current) {
    throw new Error('Malformed forecast payload: missing "current" block');
  }

  const current = raw.current;
  const daily = raw.daily ?? {};
  const hourlyStart = current.time;

  const dailyPoints = Array.isArray(daily.time)
    ? daily.time.map((date, i) => ({
        date,
        min: daily.temperature_2m_min[i],
        max: daily.temperature_2m_max[i],
        weatherCode: daily.weather_code[i],
      }))
    : [];

  return {
    location: {
      ...location,
      id: location.id ?? locationId(location.latitude, location.longitude),
      timezone: raw.timezone ?? location.timezone,
    },
    current: {
      time: current.time,
      temperature: current.temperature_2m,
      apparentTemperature: current.apparent_temperature ?? current.temperature_2m,
      weatherCode: current.weather_code,
      windSpeed: current.wind_speed_10m ?? 0,
      humidity: current.relative_humidity_2m ?? 0,
      isDay: current.is_day === undefined ? true : Boolean(current.is_day),
    },
    hourly: sliceHourly(raw.hourly, hourlyStart, 24),
    daily: dailyPoints,
  };
}
