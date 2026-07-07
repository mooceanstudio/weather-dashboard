import { test } from 'node:test';
import assert from 'node:assert/strict';

import { hashString, mulberry32, seededRandom } from '../src/lib/prng.js';
import {
  synthesizeForecast,
  baselineTemperature,
  pickWeatherCode,
  formatLocalIso,
} from '../src/lib/synth.js';
import { normaliseForecast } from '../src/lib/transform.js';

const berlin = { id: '52.52,13.405', name: 'Berlin', country: 'Germany', latitude: 52.52, longitude: 13.405 };
const singapore = { id: '1.3521,103.8198', name: 'Singapore', country: 'Singapore', latitude: 1.3521, longitude: 103.8198 };

test('hashString is deterministic and unsigned', () => {
  const a = hashString('Berlin|2026-07-07');
  const b = hashString('Berlin|2026-07-07');
  assert.equal(a, b);
  assert.ok(a >= 0 && a <= 0xffffffff);
  assert.notEqual(hashString('Berlin'), hashString('berlin'));
});

test('mulberry32 yields reproducible values in [0, 1)', () => {
  const r1 = mulberry32(12345);
  const r2 = mulberry32(12345);
  for (let i = 0; i < 100; i += 1) {
    const v = r1();
    assert.ok(v >= 0 && v < 1);
    assert.equal(v, r2());
  }
});

test('seededRandom keyed by a string is reproducible', () => {
  const a = seededRandom('key');
  const b = seededRandom('key');
  assert.equal(a(), b());
});

test('formatLocalIso produces Open-Meteo-style timestamps', () => {
  const date = new Date(Date.UTC(2026, 6, 7, 9, 0, 0));
  assert.equal(formatLocalIso(date), '2026-07-07T09:00');
  assert.equal(formatLocalIso(date, false), '2026-07-07');
});

test('baselineTemperature makes the tropics warmer than high latitudes', () => {
  const when = new Date(Date.UTC(2026, 6, 7, 15, 0, 0));
  const tropical = baselineTemperature(1.35, when);
  const temperate = baselineTemperature(52.52, when);
  const polar = baselineTemperature(78, when);
  assert.ok(tropical > temperate);
  assert.ok(temperate > polar);
});

test('baselineTemperature follows the seasons per hemisphere', () => {
  const noon = (month) => new Date(Date.UTC(2026, month, 15, 12, 0, 0));
  // Northern hemisphere: July warmer than January.
  assert.ok(baselineTemperature(52.52, noon(6)) > baselineTemperature(52.52, noon(0)));
  // Southern hemisphere is inverted: January warmer than July.
  assert.ok(baselineTemperature(-33.87, noon(0)) > baselineTemperature(-33.87, noon(6)));
});

test('pickWeatherCode returns snow codes in freezing conditions', () => {
  assert.equal(pickWeatherCode(0.7, -5), 71); // light precip band, below freezing
  assert.equal(pickWeatherCode(0.7, 10), 61); // light precip band, above freezing -> rain
  assert.equal(pickWeatherCode(0.1, 20), 0); // clear band
});

test('synthesizeForecast is deterministic for the same location and day', () => {
  const now = new Date(Date.UTC(2026, 6, 7, 12, 0, 0));
  const a = synthesizeForecast(berlin, now);
  const b = synthesizeForecast(berlin, now);
  assert.deepEqual(a, b);
});

test('synthesizeForecast emits a well-formed Open-Meteo envelope', () => {
  const now = new Date(Date.UTC(2026, 6, 7, 12, 0, 0));
  const raw = synthesizeForecast(berlin, now);
  assert.equal(raw.current.time, '2026-07-07T12:00');
  assert.equal(raw.hourly.time.length, raw.hourly.temperature_2m.length);
  assert.ok(raw.hourly.time.length >= 24);
  assert.equal(raw.daily.time.length, raw.daily.temperature_2m_min.length);
  // The current reading matches the hourly value at the current hour.
  const idx = raw.hourly.time.indexOf(raw.current.time);
  assert.equal(raw.current.temperature_2m, raw.hourly.temperature_2m[idx]);
});

test('synthesized data flows cleanly through normaliseForecast', () => {
  const now = new Date(Date.UTC(2026, 6, 7, 12, 0, 0));
  const forecast = normaliseForecast(synthesizeForecast(singapore, now), singapore);
  assert.equal(forecast.location.name, 'Singapore');
  assert.ok(forecast.hourly.length > 0);
  assert.ok(Number.isFinite(forecast.current.temperature));
  assert.ok(forecast.current.humidity >= 0 && forecast.current.humidity <= 100);
});

test('is_day reflects the anchored hour', () => {
  const day = synthesizeForecast(berlin, new Date(Date.UTC(2026, 6, 7, 12, 0, 0)));
  const night = synthesizeForecast(berlin, new Date(Date.UTC(2026, 6, 7, 2, 0, 0)));
  assert.equal(day.current.is_day, 1);
  assert.equal(night.current.is_day, 0);
});
