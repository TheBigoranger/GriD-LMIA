import assert from "node:assert/strict";
import test from "node:test";

import { judgePieces, setCoefficient, splitBernstein } from "../src/lib/primer-lab.ts";

const closeTo = (actual: number, expected: number, tolerance = 1e-9) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `expected ${actual} near ${expected}`);
};
const rowsClose = (actual: number[][], expected: number[][]) => {
  assert.deepEqual(actual.map((row) => row.length), expected.map((row) => row.length));
  actual.forEach((row, piece) => row.forEach((value, index) => closeTo(value, expected[piece][index])));
};

test("splitting averages neighbors as in the hand calculation", () => {
  rowsClose(splitBernstein([0.4, -0.15, 0.4]), [[0.4, 0.125, 0.125], [0.125, 0.125, 0.4]]);
  // 1, -1, 3 averages to 0, 1 and then to 1/2.
  rowsClose(splitBernstein([1, -1, 3]), [[1, 0, 0.5], [0.5, 1, 3]]);
  rowsClose(splitBernstein([2]), [[2], [2]]);
});

test("the starting row is inconclusive although its curve stays above zero", () => {
  const report = judgePieces([[0.4, -0.15, 0.4]]);
  assert.equal(report.verdict, "inconclusive");
  closeTo(report.minCoefficient, -0.15);
  closeTo(report.minimum.y, 0.125);
  closeTo(report.minimum.x, 0.5, 1e-6);
});

test("elevated and split rows of the same curve are proved", () => {
  const elevated = judgePieces([[0.4, 1 / 30, 1 / 30, 0.4]]);
  assert.equal(elevated.verdict, "proved");
  closeTo(elevated.minCoefficient, 1 / 30);
  closeTo(elevated.minimum.y, 0.125);
  assert.equal(judgePieces([[0.4, 0.125, 0.125], [0.125, 0.125, 0.4]]).verdict, "proved");
  assert.equal(judgePieces([[0, 0, 1]]).verdict, "proved");
});

test("a negative end coefficient is a violation that the coefficients reveal", () => {
  const right = judgePieces([[2, 1, -0.1]]);
  assert.equal(right.verdict, "violated");
  assert.deepEqual(right.negativeEnd, { x: 1, y: -0.1 });
  assert.deepEqual(judgePieces([[-0.2, 1, 1]]).negativeEnd, { x: 0, y: -0.2 });
  // The shared coefficient of two halves is the value at the split point.
  assert.deepEqual(judgePieces([[1, 1, -0.3], [-0.3, 1, 1]]).negativeEnd, { x: 0.5, y: -0.3 });
});

test("a curve below zero between nonnegative ends is violated, with its place in the whole cell", () => {
  // At the middle: (0.1 - 2 * 0.5 + 0.1) / 4 = -0.2.
  const whole = judgePieces([[0.1, -0.5, 0.1]]);
  assert.equal(whole.verdict, "violated");
  assert.equal(whole.negativeEnd, null);
  closeTo(whole.minimum.y, -0.2);
  // The second half has value (1 - 4 + 1) / 4 = -0.5 at its middle, which is 0.75 in the whole cell.
  const second = judgePieces([[1, 1, 1], [1, -2, 1]]);
  closeTo(second.minimum.x, 0.75, 1e-6);
  closeTo(second.minimum.y, -0.5);
});

test("a curve that touches zero is inconclusive, never a violation from rounding", () => {
  // (1 - 2 alpha)^2, and (1 - 3 alpha)^2 whose minimum lies between the sampled points.
  assert.equal(judgePieces([[1, -1, 1]]).verdict, "inconclusive");
  assert.equal(judgePieces([[1, -2, 4]]).verdict, "inconclusive");
});

test("moving the split point changes both halves", () => {
  const pieces = [[1, 2, 3], [3, 4, 5]];
  assert.deepEqual(setCoefficient(pieces, 0, 2, 9), [[1, 2, 9], [9, 4, 5]]);
  assert.deepEqual(setCoefficient(pieces, 1, 0, 9), [[1, 2, 9], [9, 4, 5]]);
  assert.deepEqual(setCoefficient(pieces, 1, 1, 9), [[1, 2, 3], [3, 9, 5]]);
  assert.deepEqual(setCoefficient([[1, 2, 3]], 0, 2, 9), [[1, 2, 9]]);
  assert.deepEqual(pieces, [[1, 2, 3], [3, 4, 5]]);
});
