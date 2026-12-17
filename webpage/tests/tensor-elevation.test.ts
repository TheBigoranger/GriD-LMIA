import assert from "node:assert/strict";
import test from "node:test";

import { buildElevationPlan } from "../src/lib/assembly-plans.ts";
import { elevateAxisSteps, tensorLabels } from "../src/lib/tensor-elevation.ts";

test("elevates [1, 3, 5, -1] from degree (1,1) to (2,1) with one step along axis one", () => {
  const steps = elevateAxisSteps([1, 3, 5, -1], [1, 1], [2, 1]);
  assert.deepEqual(steps.map((step) => [step.axis, step.degree]), [[0, [2, 1]]]);
  assert.deepEqual(steps[0].values, [1, 3, 3, 1, 5, -1]);
});

test("axis-by-axis elevation equals the sparse tensor operator and its eight entries", () => {
  const steps = elevateAxisSteps([1, 3, 5, -1], [1, 1], [2, 1]);
  const plan = buildElevationPlan({ sourceDegree: [1, 1], targetDegree: [2, 1], coefficients: [1, 3, 5, -1] });
  assert.deepEqual(steps[steps.length - 1].values, plan.transformed);
  assert.equal(plan.nnz, 4 * 2 * 1);
  assert.ok(plan.maximumSampleError < 1e-12);
});

const choose = (n: number, k: number) => {
  let value = 1;
  for (let j = 0; j < k; j += 1) value *= (n - j) / (j + 1);
  return value;
};

const tensorValue = (coefficients: number[], degree: number[], point: number[]) =>
  tensorLabels(degree).reduce((sum, label, index) => sum + coefficients[index] * label.reduce(
    (product, i, axis) => product * choose(degree[axis], i)
      * point[axis] ** i * (1 - point[axis]) ** (degree[axis] - i), 1), 0);

test("the elevated polynomial takes the value 3 at (3/4, 1/4) for both representations", () => {
  const [elevated] = elevateAxisSteps([1, 3, 5, -1], [1, 1], [2, 1]);
  assert.ok(Math.abs(tensorValue([1, 3, 5, -1], [1, 1], [0.75, 0.25]) - 3) < 1e-12);
  assert.ok(Math.abs(tensorValue(elevated.values, [2, 1], [0.75, 0.25]) - 3) < 1e-12);
});
test("a two-axis target is reached one axis at a time and malformed targets are rejected", () => {
  const steps = elevateAxisSteps([1, 3, 2, 5], [1, 1], [2, 2]);
  assert.deepEqual(steps.map((step) => [step.axis, step.degree]), [[0, [2, 1]], [1, [2, 2]]]);
  assert.deepEqual(tensorLabels([1, 1]), [[0, 0], [0, 1], [1, 0], [1, 1]]);
  assert.throws(() => elevateAxisSteps([1, 3, 2, 5], [1, 1], [0, 2]), /at least the source degree/i);
  assert.throws(() => elevateAxisSteps([1, 3, 2], [1, 1], [2, 2]), /4 finite values/i);
});