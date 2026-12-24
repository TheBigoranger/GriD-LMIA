import assert from "node:assert/strict";
import test from "node:test";

import {
  clientYToValue,
  controlPoints,
  convexHull,
  formatList,
  formatNumber,
  extendAtEdge,
  hasModifier,
  formatTicks,
  minimumOnUnit,
  niceTicks,
  sliderKeyValue,
  sliderStep,
  spreadLabels,
  stableRange,
} from "../src/lib/bernstein-plot.ts";

const closeTo = (actual: number, expected: number, tolerance = 1e-12) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `expected ${actual} near ${expected}`);
};

test("formats numbers without stray points, signed zeros, or long tails", () => {
  assert.equal(formatNumber(0.57 * 100), "57");
  assert.equal(formatNumber(0.1 + 0.2), "0.3");
  assert.equal(formatNumber(1 / 3), "0.333333");
  assert.equal(formatNumber(1 / 30, 4), "0.03333");
  assert.equal(formatNumber(-0), "0");
  assert.equal(formatNumber(0.00001234), "1.234e-5");
  assert.equal(formatNumber(1234567), "1.23457e6");
  assert.equal(formatNumber(1e308), "1e308");
});

test("formats a row relative to its largest entry so rounding noise reads as zero", () => {
  assert.equal(formatList([1, 5.5e-17, -5.5e-17, 3]), "1, 0, 0, 3");
  assert.equal(formatList([0.4, 1 / 30, -0.15], 4), "0.4, 0.03333, -0.15");
  assert.equal(formatList([1e-20]), "1e-20");
});

test("chooses three to six round ticks and includes zero when it is in range", () => {
  assert.deepEqual(niceTicks(-0.205, 0.455), [-0.2, 0, 0.2, 0.4]);
  assert.deepEqual(niceTicks(0, 1), [0, 0.2, 0.4, 0.6, 0.8, 1]);
  assert.deepEqual(niceTicks(10, 30), [10, 15, 20, 25, 30]);
  for (const [min, max] of [[-1e307, 1.1e308], [3, 5], [-7.3, 0.2], [1e-9, 4e-9]]) {
    const count = niceTicks(min, max).length;
    assert.ok(count >= 3 && count <= 6, `${min}..${max} gave ${count} ticks`);
  }
  assert.deepEqual(niceTicks(0, 5e-324), [0, 5e-324]);
});

test("tick labels stay distinct for a narrow range far from zero", () => {
  assert.deepEqual(formatTicks([-0.2, 0, 0.2]), ["-0.2", "0", "0.2"]);
  assert.deepEqual(
    formatTicks([1234567.1, 1234567.2, 1234567.3]),
    ["1234567.1", "1234567.2", "1234567.3"],
  );
});

test("keeps the previous range while the data fit and still fill it", () => {
  const first = stableRange(null, [0, 10]);
  assert.deepEqual(first, { min: -1, max: 11 });
  assert.equal(stableRange(first, [1, 9]), first);
  assert.deepEqual(stableRange(first, [0, 20]), { min: -2, max: 22 });
  assert.deepEqual(stableRange(first, [0, 1]), { min: -0.1, max: 1.1 });
  const constant = stableRange(null, [4, 4]);
  assert.equal(stableRange(constant, [4, 4]), constant);
});

test("a drag released at an edge gets half a range of extra room there", () => {
  const range = { min: 0, max: 10 };
  assert.deepEqual(extendAtEdge(range, 0.3), { min: -5, max: 10 });
  assert.deepEqual(extendAtEdge(range, 10), { min: 0, max: 15 });
  assert.equal(extendAtEdge(range, 5), range);
});

test("places coefficient i of degree m at i/m", () => {
  assert.deepEqual(controlPoints([0.4, -0.15, 0.4]), [
    { x: 0, y: 0.4 }, { x: 0.5, y: -0.15 }, { x: 1, y: 0.4 },
  ]);
  assert.deepEqual(controlPoints([7]), [{ x: 0.5, y: 7 }]);
});

test("finds the convex hull of control points", () => {
  const hull = convexHull([
    { x: 0, y: 1 }, { x: 1 / 3, y: 2 }, { x: 2 / 3, y: 1 }, { x: 1, y: 2 },
  ]);
  assert.deepEqual(hull, [
    { x: 0, y: 1 }, { x: 2 / 3, y: 1 }, { x: 1, y: 2 }, { x: 1 / 3, y: 2 },
  ]);
  assert.deepEqual(convexHull([{ x: 0, y: 0 }, { x: 0.5, y: 5 }, { x: 1, y: 0 }]).length, 3);
  // Interior and collinear points are not corners.
  assert.deepEqual(convexHull([{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }]).length, 2);
});

test("slider steps are powers of ten that give 40 to 400 positions", () => {
  assert.equal(sliderStep({ min: -0.205, max: 0.455 }), 0.01);
  assert.equal(sliderStep({ min: 0, max: 5 }), 0.1);
  assert.equal(sliderStep({ min: 0, max: 1 }), 0.01);
});

test("maps every slider key and ignores the others", () => {
  const limits = { min: -0.205, max: 0.455, step: 0.01 };
  assert.equal(sliderKeyValue("ArrowUp", 0.4, limits), 0.41);
  assert.equal(sliderKeyValue("ArrowRight", 0.4, limits), 0.41);
  assert.equal(sliderKeyValue("ArrowDown", 0.4, limits), 0.39);
  assert.equal(sliderKeyValue("ArrowLeft", 0.4, limits), 0.39);
  assert.equal(sliderKeyValue("PageUp", 0.2, limits), 0.3);
  assert.equal(sliderKeyValue("PageDown", 0.2, limits), 0.1);
  assert.equal(sliderKeyValue("Home", 0.2, limits), -0.2);
  assert.equal(sliderKeyValue("End", 0.2, limits), 0.45);
  assert.equal(sliderKeyValue("Tab", 0.2, limits), null);
});

test("leaves browser shortcuts such as Alt+Left and Ctrl+Home to the browser", () => {
  const plain = { altKey: false, ctrlKey: false, metaKey: false };
  assert.equal(hasModifier(plain), false);
  assert.equal(hasModifier({ ...plain, altKey: true }), true);
  assert.equal(hasModifier({ ...plain, ctrlKey: true }), true);
  assert.equal(hasModifier({ ...plain, metaKey: true }), true);
});

test("maps a pointer height to a value and clamps it to the visible range", () => {
  const geometry = { height: 300, margin: { top: 20, bottom: 40 } };
  const range = { min: -1, max: 2 };
  // The plot area is 240 px high, so one unit is 80 px at scale one.
  const bounds = { top: 100, height: 300 };
  assert.equal(clientYToValue(120, bounds, geometry, range), 2);
  assert.equal(clientYToValue(360, bounds, geometry, range), -1);
  assert.equal(clientYToValue(280, bounds, geometry, range), 0);
  assert.equal(clientYToValue(0, bounds, geometry, range), 2);
  // At half size the same value sits at half the distance from the top.
  assert.equal(clientYToValue(190, { top: 100, height: 150 }, geometry, range), 0);
});

test("separates direct labels and keeps them inside the plot", () => {
  assert.deepEqual(spreadLabels([100, 102], 14, 0, 200), [100, 114]);
  assert.deepEqual(spreadLabels([102, 100], 14, 0, 200), [114, 100]);
  assert.deepEqual(spreadLabels([100, 102], 14, 0, 110), [96, 110]);
  assert.deepEqual(spreadLabels([20, 90], 14, 0, 200), [20, 90]);
});

test("finds the minimum of a curve between samples and at an endpoint", () => {
  // 0.4 - 1.1 a + 1.1 a^2 has its minimum 0.125 at a = 1/2.
  const middle = minimumOnUnit([0.4, -0.15, 0.4]);
  closeTo(middle.x, 0.5, 1e-6);
  closeTo(middle.y, 0.125);
  // 1 - 4a + 6a^2 has its minimum 1/3 at a = 1/3.
  const third = minimumOnUnit([1, -1, 3]);
  closeTo(third.x, 1 / 3, 1e-6);
  closeTo(third.y, 1 / 3);
  assert.deepEqual(minimumOnUnit([2, 1, -0.1]), { x: 1, y: -0.1 });
  assert.equal(minimumOnUnit([5]).y, 5);
});
