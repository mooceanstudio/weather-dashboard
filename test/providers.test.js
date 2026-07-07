import { test } from 'node:test';
import assert from 'node:assert/strict';

import { withFallback } from '../src/providers/index.js';
import { createOfflineProvider } from '../src/providers/offline.js';
import { mapGeocodingResult, createOpenMeteoProvider } from '../src/providers/openMeteo.js';

test('mapGeocodingResult normalises an Open-Meteo geocoding hit', () => {
  const mapped = mapGeocodingResult({
    name: 'Berlin',
    country: 'Germany',
    latitude: 52.52,
    longitude: 13.405,
    timezone: 'Europe/Berlin',
  });
  assert.deepEqual(mapped, {
    id: '52.52,13.405',
    name: 'Berlin',
    country: 'Germany',
    latitude: 52.52,
    longitude: 13.405,
    timezone: 'Europe/Berlin',
  });
});

test('offline provider geocodes and forecasts against bundled data', async () => {
  const provider = createOfflineProvider({ latencyMs: 0, now: () => new Date(Date.UTC(2026, 6, 7, 12)) });
  const matches = await provider.geocode('ber');
  assert.ok(matches.some((c) => c.name === 'Berlin'));

  const forecast = await provider.getForecast(matches[0]);
  assert.equal(forecast.location.name, 'Berlin');
  assert.ok(forecast.hourly.length > 0);
});

test('withFallback recovers from a primary failure', async () => {
  let fellBack = null;
  const failing = {
    id: 'primary',
    label: 'Primary',
    geocode: async () => {
      throw new Error('network down');
    },
    getForecast: async () => {
      throw new Error('network down');
    },
  };
  const offline = createOfflineProvider({ latencyMs: 0, now: () => new Date(Date.UTC(2026, 6, 7, 12)) });
  const wrapped = withFallback(failing, offline, (err) => {
    fellBack = err.message;
  });

  const results = await wrapped.geocode('tok');
  assert.ok(results.some((c) => c.name === 'Tokyo'));
  assert.equal(fellBack, 'network down');
  assert.equal(wrapped.id, 'primary', 'wrapper keeps the primary identity');
});

test('withFallback does NOT swallow abort errors', async () => {
  const aborting = {
    id: 'p',
    label: 'P',
    geocode: async () => {
      const err = new Error('aborted');
      err.name = 'AbortError';
      throw err;
    },
    getForecast: async () => ({}),
  };
  const secondary = {
    id: 's',
    label: 'S',
    geocode: async () => [{ name: 'should-not-be-used' }],
    getForecast: async () => ({}),
  };
  const wrapped = withFallback(aborting, secondary);
  await assert.rejects(() => wrapped.geocode('x'), /aborted/);
});

test('createOpenMeteoProvider uses an injected fetch and hits the documented endpoints', async () => {
  /** @type {string[]} */
  const urls = [];
  const fakeFetch = async (url) => {
    urls.push(url);
    if (url.includes('/v1/search')) {
      return {
        ok: true,
        json: async () => ({ results: [{ name: 'Paris', country: 'France', latitude: 48.85, longitude: 2.35 }] }),
      };
    }
    return {
      ok: true,
      json: async () => ({
        timezone: 'Europe/Paris',
        current: { time: '2026-07-07T12:00', temperature_2m: 24, weather_code: 1 },
        hourly: { time: ['2026-07-07T12:00'], temperature_2m: [24] },
        daily: { time: ['2026-07-07'], temperature_2m_min: [15], temperature_2m_max: [26], weather_code: [1] },
      }),
    };
  };

  const provider = createOpenMeteoProvider({ fetchImpl: fakeFetch });
  const [city] = await provider.geocode('Paris');
  assert.equal(city.name, 'Paris');

  const forecast = await provider.getForecast(city);
  assert.equal(forecast.current.temperature, 24);
  assert.ok(urls[0].startsWith('https://geocoding-api.open-meteo.com/v1/search'));
  assert.ok(urls[1].startsWith('https://api.open-meteo.com/v1/forecast'));
  assert.ok(urls[1].includes('timezone=auto'));
});

test('createOpenMeteoProvider surfaces HTTP errors', async () => {
  const provider = createOpenMeteoProvider({
    fetchImpl: async () => ({ ok: false, status: 503, statusText: 'Service Unavailable', json: async () => ({}) }),
  });
  await assert.rejects(() => provider.geocode('x'), /503/);
});
