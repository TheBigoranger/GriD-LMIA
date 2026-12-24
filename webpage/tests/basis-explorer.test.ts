import assert from "node:assert/strict";
import test from "node:test";

import { basisCurves, weightedAverage } from "../src/lib/basis-explorer.ts";

const closeTo = (actual: number, expected: number, tolerance = 1e-12) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `expected ${actual} near ${expected}`);
};

test("the drawn degree-two basis curves are nonnegative and sum to one", () => {
  const curves = basisCurves(2);
  assert.equal(curves.length, 3);
  for (let index = 0; index < curves[0].length; index += 1) {
    const heights = curves.map((curve) => curve[index].y);
    assert.ok(heights.every((height) => height >= 0));
    closeTo(heights.reduce((sum, height) => sum + height, 0), 1);
  }
});

test("the drawn curves pass through hand-computed heights", () => {
  const curves = basisCurves(2);
  const heightsAt = (x: number) => curves.map((curve) => curve.find((point) => point.x === x)!.y);
  // At 1/4: (3/4)^2, 2(3/4)(1/4), (1/4)^2. At 1/2 the middle curve reaches its maximum 1/2.
  [0.5625, 0.375, 0.0625].forEach((value, label) => closeTo(heightsAt(0.25)[label], value));
  [0.25, 0.5, 0.25].forEach((value, label) => closeTo(heightsAt(0.5)[label], value));
  closeTo(Math.max(...curves[1].map((point) => point.y)), 0.5);
});

test("a value is the weighted average of its coefficients", () => {
  // q = 1 + 2a - a^2 has coefficients (1, 2, 2), so q(1/2) = 1.75 and q(1/4) = 1.4375.
  const half = weightedAverage([1, 2, 2], 0.5);
  assert.deepEqual(half.rows.map((row) => row.product), [0.25, 1, 0.5]);
  closeTo(half.weightSum, 1);
  closeTo(half.value, 1.75);
  closeTo(weightedAverage([1, 2, 2], 0.25).value, 1.4375);
  closeTo(weightedAverage([1, 2, 2], 0).value, 1);
  closeTo(weightedAverage([1, 2, 2], 1).value, 2);
});

test("a weighted average rejects an empty row", () => {
  assert.throws(() => weightedAverage([], 0.5), /nonnegative integer/);
});
