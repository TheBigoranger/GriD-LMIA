import assert from "node:assert/strict";
import test from "node:test";

import { parseRateBounds } from "../src/lib/manual-explorers.ts";
import { boxEdges, rateRowFormula, rateScale, rateVertices } from "../src/lib/rate-rows.ts";

test("reads rate bounds in MATLAB brackets", () => {
  const expected = [[-1, 2], [-3, 5]];
  assert.deepEqual(parseRateBounds("[-1 2; -3 5]").bounds, expected);
  assert.deepEqual(parseRateBounds("  [-1, 2\n -3, 5];  ").bounds, expected);
  assert.deepEqual(parseRateBounds("-1 2; -3 5").bounds, expected);
  assert.throws(() => parseRateBounds("[-1 2; -3 5"), /brackets/i);
  assert.throws(() => parseRateBounds("[[-1 2]]"), /brackets/i);
  assert.throws(() => parseRateBounds("[]"), /one to three/i);
  assert.throws(() => parseRateBounds("[-1 2 3]"), /lower.*upper/i);
});

test("scales one rate axis and keeps zero visible unless that flattens the box", () => {
  const wide = rateScale(-1, 2);
  assert.equal(wide.position(-1), 0);
  assert.equal(wide.position(2), 1);
  assert.ok(Math.abs(wide.zero! - 1 / 3) < 1e-12);

  const positive = rateScale(1, 3);
  assert.ok(Math.abs(positive.position(1) - 1 / 3) < 1e-12);
  assert.equal(positive.zero, 0);

  const fixed = rateScale(1, 1);
  assert.equal(fixed.position(1), 1);
  assert.equal(fixed.zero, 0);

  const zero = rateScale(0, 0);
  assert.equal(zero.position(0), 0.5);
  assert.equal(zero.zero, 0.5);

  const far = rateScale(100, 101);
  assert.deepEqual([far.position(100), far.position(101), far.zero], [0, 1, null]);

  const huge = rateScale(-1e308, 1e308);
  assert.deepEqual([huge.position(-1e308), huge.position(1e308), huge.zero], [0, 1, 0.5]);
});

test("joins the vertices that differ in one rate", () => {
  assert.deepEqual(boxEdges(rateVertices([[-1, 2], [-3, 5]])), [[0, 1], [0, 2], [1, 3], [2, 3]]);
  assert.deepEqual(boxEdges(rateVertices([[1, 1], [-3, 5]])), [[0, 1]]);
  assert.deepEqual(boxEdges(rateVertices([[2, 2]])), []);
  assert.equal(boxEdges(rateVertices([[0, 1], [0, 1], [0, 1]])).length, 12);
});

test("writes the stored row as a weighted sum of partial derivatives", () => {
  assert.equal(rateRowFormula([-1, 5]), "−1 ∂P/∂ρ₁ + 5 ∂P/∂ρ₂");
  assert.equal(rateRowFormula([2, -3]), "2 ∂P/∂ρ₁ − 3 ∂P/∂ρ₂");
  assert.equal(rateRowFormula([0.1]), "0.1 ∂P/∂ρ₁");
  assert.equal(rateRowFormula([0, 0, -4]), "0 ∂P/∂ρ₁ + 0 ∂P/∂ρ₂ − 4 ∂P/∂ρ₃");
});
