import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createMemoryStorage } from '../src/lib/storage.js';
import { ForecastCache, isFresh, wrapEntry, formatAge, CACHE_KEY } from '../src/lib/cache.js';

const forecast = { location: { id: 'x' }, current: { temperature: 20 }, hourly: [], daily: [] };

test('wrapEntry stamps the capture time', () => {
  const entry = wrapEntry(forecast, 1000);
  assert.equal(entry.cachedAt, 1000);
  assert.equal(entry.forecast, forecast);
});

test('isFresh respects the TTL window', () => {
  const entry = wrapEntry(forecast, 1000);
  assert.equal(isFresh(entry, 500, 1400), true);
  assert.equal(isFresh(entry, 500, 1500), true);
  assert.equal(isFresh(entry, 500, 1501), false);
  assert.equal(isFresh(undefined, 500, 1000), false);
  assert.equal(isFresh({}, 500, 1000), false);
});

test('formatAge renders human-friendly relative ages', () => {
  const now = 10_000_000;
  assert.equal(formatAge(now, now), 'just now');
  assert.equal(formatAge(now - 5 * 60_000, now), '5 min ago');
  assert.equal(formatAge(now - 3 * 3_600_000, now), '3 h ago');
  assert.equal(formatAge(now - 2 * 86_400_000, now), '2 d ago');
});

test('ForecastCache persists entries through the storage backend', () => {
  const storage = createMemoryStorage();
  const cache = new ForecastCache(storage);
  cache.set('city-1', forecast, 1234);
  assert.equal(cache.get('city-1').cachedAt, 1234);

  // A fresh instance over the same storage sees the persisted entry.
  const reopened = new ForecastCache(storage);
  assert.equal(reopened.get('city-1').cachedAt, 1234);
  assert.ok(storage.getItem(CACHE_KEY).includes('city-1'));
});

test('ForecastCache.delete removes an entry and flushes', () => {
  const storage = createMemoryStorage();
  const cache = new ForecastCache(storage);
  cache.set('a', forecast, 1);
  cache.delete('a');
  assert.equal(cache.get('a'), undefined);
  assert.equal(new ForecastCache(storage).get('a'), undefined);
});

test('ForecastCache tolerates corrupt persisted data', () => {
  const storage = createMemoryStorage();
  storage.setItem(CACHE_KEY, 'not-json');
  const cache = new ForecastCache(storage);
  assert.equal(cache.get('anything'), undefined);
});
