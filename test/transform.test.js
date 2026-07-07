import { test } from 'node:test';
import assert from 'node:assert/strict';

import { normaliseForecast, sliceHourly, locationId } from '../src/lib/transform.js';

/** A minimal Open-Meteo-shaped envelope for tests. */
function sampleRaw() {
  return {
    timezone: 'Europe/Berlin',
    current: {
      time: '2026-07-07T12:00',
      temperature_2m: 21.3,
      apparent_temperature: 20.1,
      relative_humidity_2m: 55,
      wind_speed_10m: 12,
      weather_code: 2,
      is_day: 1,
    },
    hourly: {
      time: ['2026-07-07T11:00', '2026-07-07T12:00', '2026-07-07T13:00', '2026-07-07T14:00'],
      temperature_2m: [19, 21, 23, 22],
    },
    daily: {
      time: ['2026-07-07', '2026-07-08'],
      temperature_2m_min: [14, 15],
      temperature_2m_max: [24, 26],
      weather_code: [2, 61],
    },
  };
}

const berlin = { id: '52.52,13.405', name: 'Berlin', country: 'Germany', latitude: 52.52, longitude: 13.405 };

test('locationId rounds coordinates to a stable id', () => {
  assert.equal(locationId(52.520001, 13.4049999), '52.52,13.405');
  assert.equal(locationId(-33.8688, 151.2093), '-33.8688,151.2093');
});

test('sliceHourly returns points at or after the lower bound, capped by count', () => {
  const hourly = sampleRaw().hourly;
  const points = sliceHourly(hourly, '2026-07-07T12:00', 2);
  assert.equal(points.length, 2);
  assert.deepEqual(points[0], { time: '2026-07-07T12:00', temperature: 21 });
  assert.deepEqual(points[1], { time: '2026-07-07T13:00', temperature: 23 });
});

test('sliceHourly tolerates a missing hourly block', () => {
  assert.deepEqual(sliceHourly(undefined, '2026-07-07T12:00', 5), []);
});

test('normaliseForecast maps current conditions to canonical fields', () => {
  const forecast = normaliseForecast(sampleRaw(), berlin);
  assert.equal(forecast.current.temperature, 21.3);
  assert.equal(forecast.current.apparentTemperature, 20.1);
  assert.equal(forecast.current.humidity, 55);
  assert.equal(forecast.current.windSpeed, 12);
  assert.equal(forecast.current.weatherCode, 2);
  assert.equal(forecast.current.isDay, true);
});

test('normaliseForecast starts the hourly series at the current hour', () => {
  const forecast = normaliseForecast(sampleRaw(), berlin);
  assert.equal(forecast.hourly[0].time, '2026-07-07T12:00');
  assert.equal(forecast.hourly.length, 3);
});

test('normaliseForecast builds the daily series', () => {
  const forecast = normaliseForecast(sampleRaw(), berlin);
  assert.equal(forecast.daily.length, 2);
  assert.deepEqual(forecast.daily[1], { date: '2026-07-08', min: 15, max: 26, weatherCode: 61 });
});

test('normaliseForecast preserves the provided location and adds timezone', () => {
  const forecast = normaliseForecast(sampleRaw(), berlin);
  assert.equal(forecast.location.name, 'Berlin');
  assert.equal(forecast.location.timezone, 'Europe/Berlin');
});

test('normaliseForecast fills sensible defaults for optional fields', () => {
  const raw = sampleRaw();
  delete raw.current.apparent_temperature;
  delete raw.current.is_day;
  delete raw.current.relative_humidity_2m;
  const forecast = normaliseForecast(raw, berlin);
  assert.equal(forecast.current.apparentTemperature, forecast.current.temperature);
  assert.equal(forecast.current.isDay, true);
  assert.equal(forecast.current.humidity, 0);
});

test('normaliseForecast rejects a payload with no current block', () => {
  assert.throws(() => normaliseForecast({ hourly: {} }, berlin), /missing "current"/);
  assert.throws(() => normaliseForecast(null, berlin), /Malformed/);
});
