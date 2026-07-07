/**
 * Temperature trend chart component (inline SVG, no chart library).
 *
 * Consumes the pure {@link module:lib/chart} geometry and paints an accessible
 * SVG: a gradient-filled area, the trend line, axis guide labels, and hover
 * dots with native tooltips. Temperatures are converted to the active display
 * unit at render time only.
 *
 * @module components/chart
 */

import { buildChartModel } from '../lib/chart.js';
import { formatTemperature } from '../lib/units.js';
import { svg, el } from '../lib/dom.js';

/**
 * @typedef {import('../lib/transform.js').HourlyPoint} HourlyPoint
 * @typedef {import('../lib/units.js').Unit} Unit
 */

/**
 * Extract the hour label ("13") from an ISO-ish timestamp.
 * @param {string} iso
 * @returns {string}
 */
function hourLabel(iso) {
  const match = /T(\d{2}):/.exec(iso);
  return match ? match[1] : '';
}

/**
 * Render the trend chart for an hourly series.
 *
 * @param {HourlyPoint[]} series
 * @param {Unit} unit
 * @param {string} gradientId unique id so multiple charts don't share a def
 * @returns {SVGElement}
 */
export function renderChart(series, unit, gradientId) {
  const width = 640;
  const height = 220;
  const model = buildChartModel(series, { width, height, padding: 28 });

  const root = svg('svg', {
    viewBox: `0 0 ${width} ${height}`,
    class: 'trend-chart',
    preserveAspectRatio: 'none',
    role: 'img',
    'aria-label': `Temperature trend over the next ${series.length} hours`,
  });

  const defs = svg('defs');
  const gradient = svg('linearGradient', { id: gradientId, x1: '0', y1: '0', x2: '0', y2: '1' });
  gradient.append(
    svg('stop', { offset: '0%', 'stop-color': 'var(--chart-fill-top)' }),
    svg('stop', { offset: '100%', 'stop-color': 'var(--chart-fill-bottom)' }),
  );
  defs.append(gradient);
  root.append(defs);

  if (series.length === 0) {
    root.append(
      svg('text', { x: width / 2, y: height / 2, class: 'chart-empty', 'text-anchor': 'middle' }),
    );
    /** @type {any} */ (root.lastChild).textContent = 'No data';
    return root;
  }

  // Horizontal guide lines at min / mid / max.
  const guideValues = [model.max, (model.max + model.min) / 2, model.min];
  guideValues.forEach((value, i) => {
    const y = model.layout.padding + (i / 2) * (height - model.layout.padding * 2);
    root.append(
      svg('line', { x1: model.layout.padding, y1: y, x2: width - model.layout.padding, y2: y, class: 'chart-grid' }),
    );
    const label = svg('text', { x: 4, y: y - 4, class: 'chart-axis-label' });
    /** @type {any} */ (label).textContent = formatTemperature(value, unit, { withUnit: false });
    root.append(label);
  });

  root.append(svg('path', { d: model.areaPath, fill: `url(#${gradientId})`, class: 'chart-area' }));
  root.append(svg('path', { d: model.linePath, class: 'chart-line' }));

  // Sparse hour labels along the x-axis (every 4th point).
  model.points.forEach((pt, i) => {
    if (i % 4 === 0) {
      const label = svg('text', { x: pt.x, y: height - 8, class: 'chart-time-label', 'text-anchor': 'middle' });
      /** @type {any} */ (label).textContent = hourLabel(pt.time);
      root.append(label);
    }
  });

  // Interactive dots with native tooltips.
  model.points.forEach((pt) => {
    const dot = svg('circle', { cx: pt.x, cy: pt.y, r: 3.5, class: 'chart-dot' });
    const title = svg('title');
    /** @type {any} */ (title).textContent = `${hourLabel(pt.time)}:00 · ${formatTemperature(pt.value, unit)}`;
    dot.append(title);
    root.append(dot);
  });

  return el('div', { class: 'chart-wrap' }, [root]);
}
