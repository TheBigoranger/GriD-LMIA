import assert from "node:assert/strict";
import test from "node:test";

import {
  polyaLevels,
  polyaTensorLevels,
  quadraticElevatedMinimum,
} from "../src/lib/polya-ladder.ts";

const closeTo = (actual: number, expected: number, tolerance = 1e-12) => {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `expected ${actual} to be within ${tolerance} of ${expected}`,
  );
};

test("alpha^2 - alpha + 0.35 fails at increment zero and passes after one elevation", () => {
  const levels = polyaLevels([0.35, -0.15, 0.35], [0, 1]);
  assert.equal(levels[0].passes, false);
  closeTo(levels[0].minimum, -0.15);
  assert.equal(levels[1].passes, true);
  assert.equal(levels[1].degree, 3);
  [0.35, 1 / 60, 1 / 60, 0.35].forEach((value, index) => closeTo(levels[1].coefficients[index], value));
});

test("alpha^2 - alpha + 0.31 fails at increments 0, 1, 2 and passes at increment 3", () => {
  const levels = polyaLevels([0.31, -0.19, 0.31], [0, 1, 2, 3]);
  assert.deepEqual(levels.map((level) => level.degree), [2, 3, 4, 5]);
  assert.deepEqual(levels.map((level) => level.passes), [false, false, false, true]);
  [-0.19, -7 / 300, -7 / 300, 0.01].forEach((value, index) => closeTo(levels[index].minimum, value));
  [0.31, 0.11, 0.01, 0.01, 0.11, 0.31].forEach((value, index) =>
    closeTo(levels[3].coefficients[index], value));
  [0.31, 0.06, -7 / 300, 0.06, 0.31].forEach((value, index) =>
    closeTo(levels[2].coefficients[index], value));
});

test("closed-form minimum agrees with elevation for every increment through eight", () => {
  for (const c of [0.35, 0.31]) {
    for (let increment = 0; increment <= 8; increment += 1) {
      const level = polyaLevels([c, c - 0.5, c], [increment])[0];
      closeTo(level.minimum, quadraticElevatedMinimum(c, level.degree));
    }
  }
  assert.throws(() => quadraticElevatedMinimum(0.35, 1), /at least two/i);
});

test("only the first-axis increment repairs S = alpha1^2 - alpha1 + 0.35 + 0.5 alpha2", () => {
  const coefficients = [0.35, 0.85, -0.15, 0.35, 0.35, 0.85];
  const levels = polyaTensorLevels(coefficients, [2, 1], [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [2, 0]]);
  assert.deepEqual(levels.map((level) => level.passes), [false, false, false, true, true, true]);
  assert.deepEqual(levels.map((level) => level.constraintsPerCell), [6, 9, 12, 8, 12, 10]);
  [-0.15, -0.15, -0.15, 1 / 60, 1 / 60, 1 / 60].forEach((value, index) => closeTo(levels[index].minimum, value));
  assert.throws(() => polyaTensorLevels(coefficients, [2, 1], [[1]]), /same number of axes/i);
});