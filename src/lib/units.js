/**
 * Temperature unit conversions and formatting.
 *
 * All provider data is stored internally in Celsius. Conversions to the
 * user-selected display unit happen only at render time, which keeps the
 * cached model canonical and unit-agnostic.
 *
 * @module lib/units
 */

/** @typedef {'celsius' | 'fahrenheit'} Unit */

/**
 * Convert a Celsius value to Fahrenheit.
 *
 * @param {number} celsius
 * @returns {number} temperature in degrees Fahrenheit
 */
export function celsiusToFahrenheit(celsius) {
  return celsius * (9 / 5) + 32;
}

/**
 * Convert a Fahrenheit value to Celsius.
 *
 * @param {number} fahrenheit
 * @returns {number} temperature in degrees Celsius
 */
export function fahrenheitToCelsius(fahrenheit) {
  return (fahrenheit - 32) * (5 / 9);
}

/**
 * Convert a canonical Celsius value into the requested display unit.
 *
 * @param {number} celsius canonical temperature
 * @param {Unit} unit target display unit
 * @returns {number} temperature in the requested unit
 */
export function toDisplayUnit(celsius, unit) {
  return unit === 'fahrenheit' ? celsiusToFahrenheit(celsius) : celsius;
}

/**
 * The single-character symbol used for a unit (without the degree sign).
 *
 * @param {Unit} unit
 * @returns {'C' | 'F'}
 */
export function unitSymbol(unit) {
  return unit === 'fahrenheit' ? 'F' : 'C';
}

/**
 * Format a canonical Celsius temperature for display, rounded to the nearest
 * whole degree and suffixed with the correct unit symbol.
 *
 * @param {number} celsius canonical temperature
 * @param {Unit} unit target display unit
 * @param {{ withUnit?: boolean }} [options]
 * @returns {string} e.g. "21°C" or "70°F"
 */
export function formatTemperature(celsius, unit, options = {}) {
  const { withUnit = true } = options;
  if (!Number.isFinite(celsius)) {
    return '—';
  }
  const value = Math.round(toDisplayUnit(celsius, unit));
  return withUnit ? `${value}°${unitSymbol(unit)}` : `${value}°`;
}

/**
 * Return the opposite unit — used to drive the C/F toggle button.
 *
 * @param {Unit} unit
 * @returns {Unit}
 */
export function toggleUnit(unit) {
  return unit === 'fahrenheit' ? 'celsius' : 'fahrenheit';
}
