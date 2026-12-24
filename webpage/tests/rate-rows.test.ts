import assert from "node:assert/strict";
import test from "node:test";

import { rateLabelMargin, rateRowTable, rateVertices, vertexWeights } from "../src/lib/rate-rows.ts";

const closeTo = (actual: number, expected: number, tolerance = 1e-12) => {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `expected ${actual} to be within ${tolerance} of ${expected}`,
  );
};

// P(rho1, rho2) = rho1 + 2 rho2 + rho1 rho2 on [0, 1]^2, degree (1, 1), labels (i1, i2) with i2 fastest.
const input = {
  coefficients: [0, 2, 1, 4],
  degree: [1, 1],
  widths: [1, 1],
  bounds: [[-1, 1], [-2, 3]] as const,
};

test("builds the four rate rows of the worked two-parameter derivative", () => {
  const table = rateRowTable(input);
  assert.deepEqual(table.degree, [1, 1]);
  assert.deepEqual(table.partials[0].degree, [0, 1]);
  assert.deepEqual(table.partials[0].values, [1, 2]);
  assert.deepEqual(table.partials[1].degree, [1, 0]);
  assert.deepEqual(table.partials[1].values, [2, 3]);
  assert.deepEqual(table.elevated, [[1, 2, 1, 2], [2, 2, 3, 3]]);
  assert.deepEqual(table.vertices, [[-1, -2], [-1, 3], [1, -2], [1, 3]]);
  assert.deepEqual(table.rows, [
    [-5, -6, -7, -8],
    [5, 4, 8, 7],
    [-3, -2, -5, -4],
    [7, 8, 10, 11],
  ]);
});

test("a fixed rate axis stores fewer rows than 2^ell", () => {
  const fixed = rateRowTable({ ...input, bounds: [[-1, 1], [2, 2]] });
  assert.deepEqual(fixed.vertices, [[-1, 2], [1, 2]]);
  assert.deepEqual(fixed.rows, [[3, 2, 5, 4], [5, 6, 7, 8]]);
  assert.deepEqual(rateVertices([[1, 1], [-3, -3]]), [[1, -3]]);
});

test("long labels of the vertical rate axis widen the margin that they are drawn in", () => {
  assert.equal(rateLabelMargin(["-3", "5"]), 72);
  // Labels end 30 px left of the box, and the widest digit of the 13 px label font is under 8 px.
  for (const label of ["-0.00125", "-1.235e4", "-1.235e300"]) {
    assert.ok(rateLabelMargin([label, "0"]) >= 30 + 8 * label.length, label);
  }
  assert.equal(rateLabelMargin([]), 72);
});

test("a one-parameter derivative keeps the reduced degree", () => {
  const table = rateRowTable({ coefficients: [1, 2, 6], degree: [2], widths: [2], bounds: [[-1, 2]] });
  assert.deepEqual(table.degree, [1]);
  assert.deepEqual(table.partials[0].values, [1, 4]);
  assert.deepEqual(table.rows, [[-1, -4], [2, 8]]);
});

test("a zero-degree axis contributes the zero partial", () => {
  const table = rateRowTable({
    coefficients: [0, 1, 2], degree: [2, 0], widths: [1, 1], bounds: [[1, 1], [-1, 1]],
  });
  assert.deepEqual(table.degree, [2, 0]);
  assert.deepEqual(table.elevated[1], [0, 0, 0]);
  assert.deepEqual(table.rows, [[2, 2, 2], [2, 2, 2]]);
});

test("the rate (0, 1/2) is the equal-weight average of the four vertex rows", () => {
  const weights = vertexWeights(input.bounds, [0, 0.5]);
  weights.forEach((value) => closeTo(value, 0.25));
  closeTo(weights.reduce((sum, value) => sum + value, 0), 1);
  const { rows, elevated } = rateRowTable(input);
  const averaged = rows[0].map((_, column) => rows.reduce((sum, row, index) => sum + weights[index] * row[column], 0));
  [1, 1, 1.5, 1.5].forEach((value, column) => closeTo(averaged[column], value));
  averaged.forEach((value, column) => closeTo(value, 0 * elevated[0][column] + 0.5 * elevated[1][column]));
  assert.throws(() => vertexWeights(input.bounds, [3, 0]), /outside the rate box/i);
  assert.deepEqual(vertexWeights([[-1, 1], [2, 2]], [1, 2]), [0, 1]);
});