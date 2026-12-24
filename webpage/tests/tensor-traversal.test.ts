import assert from "node:assert/strict";
import test from "node:test";

import { buildTensor, stepLattice } from "../src/lib/manual-explorers.ts";

test("accepts one degree per axis and lists labels with the last axis fastest", () => {
  const model = buildTensor([3, 3], [2, 1]);
  assert.deepEqual(model.cells, [[1, 1], [1, 2], [2, 1], [2, 2]]);
  assert.deepEqual(model.labels, [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1]]);
  assert.equal(model.nodeCount, 9);
  assert.equal(model.coefficientsPerCell, 6);
  assert.throws(() => buildTensor([3, 3], [2]), /one degree per axis/i);
  assert.throws(() => buildTensor([3, 3], [2, 7]), /0 to 6/i);
});

test("arrow keys follow the drawing, where the last axis points up", () => {
  // Drawn with 3 columns and 2 rows. Storage numbers: bottom row 0 2 4, top row 1 3 5.
  const step = (index: number, key: string) => stepLattice(index, [3, 2], key);
  assert.equal(step(0, "ArrowRight"), 2);
  assert.equal(step(2, "ArrowLeft"), 0);
  assert.equal(step(0, "ArrowUp"), 1);
  assert.equal(step(1, "ArrowUp"), 1);
  assert.equal(step(3, "ArrowDown"), 2);
  assert.equal(step(2, "ArrowDown"), 2);
  assert.equal(step(4, "ArrowRight"), 4);
  assert.equal(step(1, "ArrowLeft"), 1);
  assert.equal(step(3, "Home"), 0);
  assert.equal(step(3, "End"), 5);
  assert.equal(step(3, "Tab"), null);
});

test("arrow keys handle one axis and cross the slices of three axes", () => {
  assert.equal(stepLattice(1, [4], "ArrowRight"), 2);
  assert.equal(stepLattice(1, [4], "ArrowUp"), 1);
  assert.equal(stepLattice(1, [4], "ArrowDown"), 1);
  // Two slices of a 2-by-3 grid. Slice 1 holds 0 to 5, and its right column is 3, 4, 5.
  assert.equal(stepLattice(4, [2, 2, 3], "ArrowRight"), 7);
  assert.equal(stepLattice(7, [2, 2, 3], "ArrowLeft"), 4);
  assert.equal(stepLattice(5, [2, 2, 3], "ArrowUp"), 5);
});
