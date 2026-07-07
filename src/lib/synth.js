/**
 * Deterministic weather synthesis.
 *
 * Produces a physically-plausible Open-Meteo-shaped forecast envelope for any
 * location and instant, with no network access. The output is a pure function
 * of (latitude, longitude, calendar day) so demos and tests are reproducible.
 *
 * The model is intentionally simple but believable:
 *   - a latitude term makes poles cold and the tropics warm;
 *   - a seasonal term follows the sun across the year (and flips hemispheres);
 *   - a diurnal term gives a daily peak in mid-afternoon;
 *   - seeded noise adds day-to-day texture without breaking determinism.
 *
 * @module lib/synth
 */

import { seededRandom, hashString } from './prng.js';

/**
 * @typedef {import('./transform.js').GeoLocation} GeoLocation
 */

const HOURS_AHEAD = 48;
const DAYS_AHEAD = 7;
const MS_PER_HOUR = 3600 * 1000;

/**
 * Pad a number to two digits.
 * @param {number} n
 * @returns {string}
 */
function pad2(n) {
  return String(n).padStart(2, '0');
}

/**
 * Format a Date as a local-naive ISO string without timezone suffix, matching
 * the shape Open-Meteo returns when `timezone=auto` (e.g. "2026-07-07T13:00").
 *
 * @param {Date} date
 * @param {boolean} [withHour]
 * @returns {string}
 */
export function formatLocalIso(date, withHour = true) {
  const base = `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
  return withHour ? `${base}T${pad2(date.getUTCHours())}:00` : base;
}

/**
 * Approximate day-of-year (0–365) for a given date.
 * @param {Date} date
 * @returns {number}
 */
function dayOfYear(date) {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const diff = date.getTime() - start;
  return Math.floor(diff / (24 * MS_PER_HOUR));
}

/**
 * Compute the smooth baseline temperature (deg C) for a location at a given
 * absolute hour, before noise. Exposed for unit testing of the climate model.
 *
 * @param {number} latitude
 * @param {Date} instant the hour to evaluate
 * @returns {number} temperature in Celsius
 */
export function baselineTemperature(latitude, instant) {
  const absLat = Math.abs(latitude);
  // Warm equator (~30C) cooling to the poles (~-15C).
  const latTerm = 30 - (absLat / 90) * 45;

  // Seasonal swing peaks around the northern summer solstice (~day 172) and
  // troughs in winter; the southern hemisphere is inverted. Amplitude grows
  // with latitude (the tropics barely vary through the year). The -82 day
  // offset places the sine's rising zero-crossing near the spring equinox.
  const doy = dayOfYear(instant);
  const seasonalPhase = ((doy - 82) / 365) * Math.PI * 2;
  const hemisphere = latitude >= 0 ? 1 : -1;
  const seasonalAmp = 2 + (absLat / 90) * 16;
  const seasonTerm = Math.sin(seasonalPhase) * seasonalAmp * hemisphere;

  // Diurnal cycle: coldest ~05:00, warmest ~15:00.
  const hour = instant.getUTCHours();
  const diurnalTerm = Math.sin(((hour - 9) / 24) * 2 * Math.PI) * 5;

  return latTerm + seasonTerm + diurnalTerm;
}

/**
 * Pick a plausible WMO weather code from a random draw and temperature so cold
 * places produce snow rather than rain.
 *
 * @param {number} roll value in [0, 1)
 * @param {number} temperature Celsius
 * @returns {number} WMO code
 */
export function pickWeatherCode(roll, temperature) {
  if (roll < 0.45) return roll < 0.2 ? 0 : roll < 0.35 ? 1 : 2;
  if (roll < 0.65) return 3;
  if (roll < 0.8) return temperature <= 1 ? 71 : 61;
  if (roll < 0.92) return temperature <= 0 ? 73 : 63;
  if (roll < 0.97) return 80;
  return 95;
}

/**
 * Synthesise a full Open-Meteo-shaped forecast envelope for a location.
 *
 * @param {GeoLocation} location
 * @param {Date} now the instant "now" is anchored to (defaults to system time)
 * @returns {Object} an Open-Meteo forecast envelope
 */
export function synthesizeForecast(location, now = new Date()) {
  const dayKey = formatLocalIso(now, false);
  const rand = seededRandom(`${location.latitude},${location.longitude}|${dayKey}`);

  // Anchor the hourly series to the top of the current hour.
  const startHour = new Date(now.getTime());
  startHour.setUTCMinutes(0, 0, 0);

  const time = [];
  const temperature_2m = [];
  const apparent_temperature = [];
  const relative_humidity_2m = [];
  const wind_speed_10m = [];
  const weather_code = [];

  for (let h = 0; h < HOURS_AHEAD; h += 1) {
    const instant = new Date(startHour.getTime() + h * MS_PER_HOUR);
    const noise = (rand() - 0.5) * 3;
    const temp = Math.round((baselineTemperature(location.latitude, instant) + noise) * 10) / 10;
    const humidity = Math.min(100, Math.max(25, Math.round(70 - temp + rand() * 20)));
    const wind = Math.round((5 + rand() * 25) * 10) / 10;
    const code = pickWeatherCode(rand(), temp);

    time.push(formatLocalIso(instant));
    temperature_2m.push(temp);
    apparent_temperature.push(Math.round((temp - wind * 0.1 + (humidity - 60) * 0.02) * 10) / 10);
    relative_humidity_2m.push(humidity);
    wind_speed_10m.push(wind);
    weather_code.push(code);
  }

  // Daily aggregates derived from the hourly series plus future days.
  const dTime = [];
  const dMin = [];
  const dMax = [];
  const dCode = [];
  const midnight = new Date(startHour.getTime());
  midnight.setUTCHours(0, 0, 0, 0);

  for (let d = 0; d < DAYS_AHEAD; d += 1) {
    const dayStart = new Date(midnight.getTime() + d * 24 * MS_PER_HOUR);
    let min = Infinity;
    let max = -Infinity;
    const dayRand = seededRandom(`${location.latitude},${location.longitude}|${formatLocalIso(dayStart, false)}`);
    for (let h = 0; h < 24; h += 1) {
      const instant = new Date(dayStart.getTime() + h * MS_PER_HOUR);
      const t = baselineTemperature(location.latitude, instant) + (dayRand() - 0.5) * 3;
      min = Math.min(min, t);
      max = Math.max(max, t);
    }
    dTime.push(formatLocalIso(dayStart, false));
    dMin.push(Math.round(min * 10) / 10);
    dMax.push(Math.round(max * 10) / 10);
    dCode.push(pickWeatherCode(dayRand(), (min + max) / 2));
  }

  const currentHourIso = formatLocalIso(startHour);
  const idx = time.indexOf(currentHourIso);
  const i = idx >= 0 ? idx : 0;
  const localHour = startHour.getUTCHours();

  return {
    latitude: location.latitude,
    longitude: location.longitude,
    timezone: location.timezone ?? 'UTC',
    generationtime_ms: 0,
    current: {
      time: currentHourIso,
      temperature_2m: temperature_2m[i],
      apparent_temperature: apparent_temperature[i],
      relative_humidity_2m: relative_humidity_2m[i],
      wind_speed_10m: wind_speed_10m[i],
      weather_code: weather_code[i],
      is_day: localHour >= 6 && localHour < 20 ? 1 : 0,
    },
    hourly: {
      time,
      temperature_2m,
      apparent_temperature,
      relative_humidity_2m,
      wind_speed_10m,
      weather_code,
    },
    daily: {
      time: dTime,
      temperature_2m_min: dMin,
      temperature_2m_max: dMax,
      weather_code: dCode,
    },
    _seed: hashString(`${location.latitude},${location.longitude}|${dayKey}`),
  };
}
