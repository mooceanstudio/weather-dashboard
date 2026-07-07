import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  celsiusToFahrenheit,
  fahrenheitToCelsius,
  toDisplayUnit,
  formatTemperature,
  unitSymbol,
  toggleUnit,
} from '../src/lib/units.js';

test('celsiusToFahrenheit converts known anchors', () => {
  assert.equal(celsiusToFahrenheit(0), 32);
  assert.equal(celsiusToFahrenheit(100), 212);
  assert.equal(celsiusToFahrenheit(-40), -40);
});

test('fahrenheitToCelsius is the inverse of celsiusToFahrenheit', () => {
  for (const c of [-40, -10, 0, 21, 37, 100]) {
    assert.ok(Math.abs(fahrenheitToCelsius(celsiusToFahrenheit(c)) - c) < 1e-9);
  }
});

test('toDisplayUnit leaves celsius untouched and converts fahrenheit', () => {
  assert.equal(toDisplayUnit(20, 'celsius'), 20);
  assert.equal(toDisplayUnit(20, 'fahrenheit'), 68);
});

test('formatTemperature rounds and appends the correct symbol', () => {
  assert.equal(formatTemperature(20.4, 'celsius'), '20°C');
  assert.equal(formatTemperature(20.6, 'celsius'), '21°C');
  assert.equal(formatTemperature(20, 'fahrenheit'), '68°F');
});

test('formatTemperature can omit the unit letter', () => {
  assert.equal(formatTemperature(21, 'celsius', { withUnit: false }), '21°');
});

test('formatTemperature guards against non-finite input', () => {
  assert.equal(formatTemperature(NaN, 'celsius'), '—');
  assert.equal(formatTemperature(Infinity, 'fahrenheit'), '—');
});

test('unitSymbol and toggleUnit round-trip', () => {
  assert.equal(unitSymbol('celsius'), 'C');
  assert.equal(unitSymbol('fahrenheit'), 'F');
  assert.equal(toggleUnit('celsius'), 'fahrenheit');
  assert.equal(toggleUnit('fahrenheit'), 'celsius');
});
