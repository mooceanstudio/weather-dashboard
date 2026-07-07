import { test } from 'node:test';
import assert from 'node:assert/strict';

import { computeDomain, buildChartModel } from '../src/lib/chart.js';

function series(...temps) {
  return temps.map((t, i) => ({ time: `2026-07-07T${String(i).padStart(2, '0')}:00`, temperature: t }));
}

test('computeDomain pads a varied series', () => {
  const { min, max } = computeDomain([10, 20]);
  assert.ok(min < 10 && max > 20, 'domain is padded beyond the data range');
});

test('computeDomain gives a flat series a visible band', () => {
  assert.deepEqual(computeDomain([15, 15, 15]), { min: 14, max: 16 });
});

test('computeDomain handles an empty series', () => {
  assert.deepEqual(computeDomain([]), { min: 0, max: 1 });
});

test('buildChartModel maps endpoints inside the padded plot area', () => {
  const model = buildChartModel(series(10, 15, 20), { width: 100, height: 100, padding: 10 });
  assert.equal(model.points.length, 3);
  // First point sits at the left padding, last at width - padding.
  assert.equal(model.points[0].x, 10);
  assert.equal(model.points[2].x, 90);
  // Every y stays within the plot area.
  for (const p of model.points) {
    assert.ok(p.y >= 10 && p.y <= 90);
  }
});

test('buildChartModel puts warmer readings higher on the canvas (smaller y)', () => {
  const model = buildChartModel(series(10, 20), { width: 100, height: 100, padding: 10 });
  assert.ok(model.points[1].y < model.points[0].y);
});

test('buildChartModel builds a closed area path and an M/L line path', () => {
  const model = buildChartModel(series(10, 12, 11), { width: 100, height: 100, padding: 10 });
  assert.match(model.linePath, /^M /);
  assert.ok(model.linePath.includes(' L '));
  assert.match(model.areaPath.trim(), /Z$/);
});

test('buildChartModel degrades gracefully for one or zero points', () => {
  const single = buildChartModel(series(21), { width: 100, height: 100, padding: 10 });
  assert.equal(single.points.length, 1);
  assert.match(single.linePath, /^M /);

  const empty = buildChartModel([], { width: 100, height: 100, padding: 10 });
  assert.equal(empty.points.length, 0);
  assert.equal(empty.linePath, '');
  assert.equal(empty.areaPath, '');
});
