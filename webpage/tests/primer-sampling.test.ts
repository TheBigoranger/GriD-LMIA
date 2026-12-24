import assert from "node:assert/strict";
import test from "node:test";

import { lowerLimit, sampledBound } from "../src/lib/primer-sampling.ts";

const closeTo = (actual: number, expected: number, tolerance = 1e-12) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `expected ${actual} near ${expected}`);
};

test("the lower limit q/(2a) takes the hand-computed node values", () => {
  closeTo(lowerLimit(0), 1 / 2);
  closeTo(lowerLimit(1 / 2), 2 / 3);
  closeTo(lowerLimit(1), 1 / 4);
  // The true cost at rho = 1/4 is 1.75 / 2.5.
  closeTo(lowerLimit(1 / 4), 0.7);
});

test("three samples give P_low and its two hand-computed dips", () => {
  const { nodes, average, worst, violated, target } = sampledBound(3);
  [1 / 2, 2 / 3, 1 / 4].forEach((value, index) => closeTo(nodes[index], value));
  closeTo(average, 25 / 48);
  closeTo(worst.x, 1 / 4);
  // S(1/4) = 2.5 * 7/12 - 1.75.
  closeTo(worst.y, -7 / 24);
  assert.equal(violated, 2);
  // Cell 2 has S = -(7/12) * 2 * alpha * (1 - alpha) / 2, so S(3/4) = -7/48.
  closeTo(target.find((point) => Math.abs(point.x - 0.75) < 1e-12)!.y, -7 / 48);
});

test("the target is zero at every sample and negative between them", () => {
  for (const count of [3, 6, 17]) {
    const { target, violated } = sampledBound(count);
    assert.equal(violated, count - 1);
    for (const { x, y } of target) {
      const sample = x * (count - 1);
      if (Math.abs(sample - Math.round(sample)) < 1e-9) closeTo(y, 0);
      else assert.ok(y < 0, `S(${x}) = ${y}`);
    }
  }
});

test("more samples match a dense MATLAB evaluation of 2aP - q", () => {
  // [count, worst S, its rho, average of P] from linspace(0, 1, 200001) and trapz.
  for (const [count, worst, rho, average] of [
    [5, -0.0875, 0.125, 0.560417],
    [9, -0.024306, 0.0625, 0.570574],
    [17, -0.006434, 0.03125, 0.573131],
  ]) {
    const model = sampledBound(count);
    closeTo(model.worst.y, worst, 1e-6);
    closeTo(model.worst.x, rho, 1e-5);
    closeTo(model.average, average, 1e-6);
  }
});

test("rejects sample counts that leave no interval", () => {
  for (const count of [1, 2.5, Number.NaN]) assert.throws(() => sampledBound(count), RangeError);
});
