/**
 * Pure geometry for the temperature trend chart.
 *
 * No chart library and no DOM here — just the maths that turns a temperature
 * series into SVG path strings. Isolating it makes the tricky bits (scaling,
 * empty/flat series, coordinate rounding) straightforward to unit test.
 *
 * @module lib/chart
 */

/**
 * @typedef {import('./transform.js').HourlyPoint} HourlyPoint
 */

/**
 * @typedef {Object} ChartLayout
 * @property {number} width viewport width in user units
 * @property {number} height viewport height in user units
 * @property {number} padding inner padding around the plot area
 */

/**
 * @typedef {Object} ChartModel
 * @property {Array<{ x: number, y: number, value: number, time: string }>} points
 * @property {string} linePath SVG path `d` for the trend line
 * @property {string} areaPath SVG path `d` for the filled area under the line
 * @property {number} min domain minimum (Celsius)
 * @property {number} max domain maximum (Celsius)
 * @property {ChartLayout} layout
 */

/** @type {ChartLayout} */
const DEFAULT_LAYOUT = { width: 640, height: 220, padding: 24 };

/**
 * Round to two decimals to keep generated SVG compact and deterministic.
 * @param {number} n
 * @returns {number}
 */
function r2(n) {
  return Math.round(n * 100) / 100;
}

/**
 * Compute a padded temperature domain for a series. A flat series is given a
 * ±1° band so the line sits in the vertical middle instead of on an edge.
 *
 * @param {number[]} values
 * @returns {{ min: number, max: number }}
 */
export function computeDomain(values) {
  if (values.length === 0) {
    return { min: 0, max: 1 };
  }
  let min = Infinity;
  let max = -Infinity;
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  if (min === max) {
    return { min: min - 1, max: max + 1 };
  }
  const pad = (max - min) * 0.12;
  return { min: min - pad, max: max + pad };
}

/**
 * Build the full chart model (points and SVG paths) for a temperature series.
 *
 * @param {HourlyPoint[]} series
 * @param {Partial<ChartLayout>} [layoutOverrides]
 * @returns {ChartModel}
 */
export function buildChartModel(series, layoutOverrides = {}) {
  const layout = { ...DEFAULT_LAYOUT, ...layoutOverrides };
  const { width, height, padding } = layout;
  const values = series.map((p) => p.temperature);
  const { min, max } = computeDomain(values);

  const plotW = width - padding * 2;
  const plotH = height - padding * 2;
  const span = max - min || 1;
  const denom = Math.max(1, series.length - 1);

  const points = series.map((p, i) => {
    const x = padding + (i / denom) * plotW;
    const y = padding + (1 - (p.temperature - min) / span) * plotH;
    return { x: r2(x), y: r2(y), value: p.temperature, time: p.time };
  });

  let linePath = '';
  if (points.length === 1) {
    // A single reading: draw a short flat segment so something is visible.
    const { x, y } = points[0];
    linePath = `M ${padding} ${y} L ${width - padding} ${y}`;
  } else if (points.length > 1) {
    linePath = points
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
      .join(' ');
  }

  const areaPath =
    points.length > 0
      ? `${linePath} L ${r2(points[points.length - 1].x)} ${height - padding} ` +
        `L ${r2(points[0].x)} ${height - padding} Z`
      : '';

  return { points, linePath, areaPath, min, max, layout };
}
