/**
 * Tiny deterministic pseudo-random utilities.
 *
 * The offline provider must be *reproducible*: the same location on the same
 * day must always synthesise the same forecast, so screenshots, demos and
 * tests are stable. A seeded generator (mulberry32) plus a string hash
 * (FNV-1a) give us that without pulling in a dependency.
 *
 * @module lib/prng
 */

/**
 * FNV-1a 32-bit string hash. Fast, well-distributed, and dependency-free —
 * perfect for turning "Berlin|2026-07-07" into a stable numeric seed.
 *
 * @param {string} input
 * @returns {number} unsigned 32-bit hash
 */
export function hashString(input) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    // 32-bit FNV prime multiplication via shifts to stay in integer range.
    hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }
  return hash >>> 0;
}

/**
 * mulberry32 seeded PRNG. Returns a function that yields floats in [0, 1).
 *
 * @param {number} seed unsigned 32-bit seed
 * @returns {() => number} generator
 */
export function mulberry32(seed) {
  let state = seed >>> 0;
  return function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Build a seeded generator directly from a string key.
 *
 * @param {string} key
 * @returns {() => number}
 */
export function seededRandom(key) {
  return mulberry32(hashString(key));
}
