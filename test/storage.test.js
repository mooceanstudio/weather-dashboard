import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  createMemoryStorage,
  coerceState,
  loadState,
  saveState,
  addCity,
  removeCity,
  toggleFavorite,
  sortByFavorite,
  STORAGE_KEY,
} from '../src/lib/storage.js';

const berlin = { id: '52.52,13.405', name: 'Berlin', country: 'Germany', latitude: 52.52, longitude: 13.405 };
const tokyo = { id: '35.6762,139.6503', name: 'Tokyo', country: 'Japan', latitude: 35.6762, longitude: 139.6503 };

test('coerceState returns defaults for garbage input', () => {
  assert.deepEqual(coerceState(null), { cities: [], favorites: [], unit: 'celsius' });
  assert.deepEqual(coerceState(42), { cities: [], favorites: [], unit: 'celsius' });
  assert.deepEqual(coerceState({ unit: 'kelvin' }).unit, 'celsius');
});

test('coerceState drops invalid cities and de-duplicates by id', () => {
  const state = coerceState({
    unit: 'fahrenheit',
    cities: [berlin, berlin, { name: 'Nowhere' }, { latitude: 1, longitude: 2, name: 'Ok' }],
  });
  assert.equal(state.unit, 'fahrenheit');
  assert.equal(state.cities.length, 2);
  assert.equal(state.cities[0].name, 'Berlin');
  assert.equal(state.cities[1].name, 'Ok');
});

test('coerceState keeps only favourites that reference a tracked city', () => {
  const state = coerceState({ cities: [berlin], favorites: [berlin.id, 'ghost', berlin.id] });
  assert.deepEqual(state.favorites, [berlin.id]);
});

test('save then load round-trips through storage', () => {
  const storage = createMemoryStorage();
  const written = saveState(storage, { cities: [berlin, tokyo], favorites: [tokyo.id], unit: 'fahrenheit' });
  assert.equal(written, true);
  const loaded = loadState(storage);
  assert.equal(loaded.cities.length, 2);
  assert.deepEqual(loaded.favorites, [tokyo.id]);
  assert.equal(loaded.unit, 'fahrenheit');
});

test('loadState recovers from corrupt JSON', () => {
  const storage = createMemoryStorage();
  storage.setItem(STORAGE_KEY, '{not json');
  assert.deepEqual(loadState(storage), { cities: [], favorites: [], unit: 'celsius' });
});

test('saveState reports failure when the backend throws', () => {
  const broken = {
    getItem: () => null,
    setItem: () => {
      throw new Error('quota exceeded');
    },
    removeItem: () => {},
  };
  assert.equal(saveState(broken, { cities: [], favorites: [], unit: 'celsius' }), false);
});

test('addCity appends and is idempotent by id', () => {
  const once = addCity([], berlin);
  assert.equal(once.length, 1);
  const twice = addCity(once, berlin);
  assert.equal(twice, once, 'returns the same array when the city already exists');
});

test('removeCity removes only the matching id', () => {
  const list = [berlin, tokyo];
  const after = removeCity(list, berlin.id);
  assert.deepEqual(after, [tokyo]);
  assert.equal(list.length, 2, 'original array is not mutated');
});

test('toggleFavorite flips membership immutably', () => {
  const on = toggleFavorite([], berlin.id);
  assert.deepEqual(on, [berlin.id]);
  const off = toggleFavorite(on, berlin.id);
  assert.deepEqual(off, []);
});

test('sortByFavorite floats favourites first while preserving order', () => {
  const cities = [berlin, tokyo];
  const sorted = sortByFavorite(cities, [tokyo.id]);
  assert.deepEqual(
    sorted.map((c) => c.name),
    ['Tokyo', 'Berlin'],
  );
  // Non-favourite ordering is stable.
  assert.deepEqual(
    sortByFavorite(cities, []).map((c) => c.name),
    ['Berlin', 'Tokyo'],
  );
});
