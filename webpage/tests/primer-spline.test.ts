import assert from "node:assert/strict";
import test from "node:test";

import { joinCells } from "../src/lib/primer-spline.ts";

const closeTo = (actual: number, expected: number, tolerance = 1e-12) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `expected ${actual} near ${expected}`);
};
const safe = [0.7, 0.75, 0.8, 0.575, 0.35];

test("a continuous pair of quadratics shares one value and keeps five free numbers", () => {
  const model = joinCells(safe, 0.5, false);
  assert.deepEqual(model.cells, [[0.7, 0.75, 0.8], [0.8, 0.575, 0.35]]);
  assert.equal(model.free, 5);
  // P_safe has the slopes (0.8 - 0.7) / 0.5 and (0.35 - 0.8) / 0.5.
  closeTo(model.slopes[0], 0.2);
  closeTo(model.slopes[1], -0.9);
});

test("control points sit at the start, middle, and end of each cell, wherever the knot is", () => {
  assert.deepEqual(joinCells(safe, 0.5, false).positions, [0, 0.25, 0.5, 0.75, 1]);
  assert.deepEqual(joinCells(safe, 0.25, false).positions, [0, 0.125, 0.25, 0.625, 1]);
});

test("matching slopes fixes the shared value and leaves four free numbers", () => {
  const even = joinCells(safe, 0.5, true);
  assert.equal(even.free, 4);
  // Equal widths give the plain average (0.75 + 0.575) / 2.
  closeTo(even.values[2], 0.6625);
  closeTo(even.slopes[0], -0.35);
  closeTo(even.slopes[1], -0.35);
  // With the knot at 1/4 the shared value is 0.75 * 0.75 + 0.25 * 0.575.
  const uneven = joinCells(safe, 0.25, true);
  closeTo(uneven.values[2], 0.70625);
  closeTo(uneven.slopes[0], -0.35);
  closeTo(uneven.slopes[1], -0.35);
  assert.deepEqual(safe, [0.7, 0.75, 0.8, 0.575, 0.35]);
});

test("rejects a knot that leaves an empty cell and a row of the wrong length", () => {
  assert.throws(() => joinCells(safe, 0, false), RangeError);
  assert.throws(() => joinCells(safe, 1, false), RangeError);
  assert.throws(() => joinCells([1, 2, 3], 0.5, false), RangeError);
});

test("a curve that is flat at the knot has the slope 0 on both sides, without rounding noise", () => {
  for (const knot of [0.23, 0.3, 0.41, 0.77]) {
    assert.deepEqual(joinCells([0.7, 0.75, 0.8, 0.75, 0.35], knot, true).slopes, [0, 0], `knot ${knot}`);
  }
  assert.ok(joinCells([0, 0, 1e-9, 1, 1], 0.5, false).slopes[0] > 0);
});
