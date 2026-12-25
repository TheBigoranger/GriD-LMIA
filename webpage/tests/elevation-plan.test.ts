import assert from "node:assert/strict";
import test from "node:test";

import { buildElevationPlan, readElevationDraft } from "../src/lib/assembly-plans.ts";

test("builds the sparse elevation operator and verifies the represented polynomial", () => {
  const plan = buildElevationPlan({ sourceDegree: [1], targetDegree: [2], coefficients: [1, 3] });

  assert.deepEqual(plan.entries, [
    { target: [0], source: [0], weight: 1 },
    { target: [1], source: [0], weight: 0.5 },
    { target: [1], source: [1], weight: 0.5 },
    { target: [2], source: [1], weight: 1 },
  ]);
  assert.deepEqual(plan.transformed, [1, 2, 3]);
  assert.equal(plan.nnz, 4);
  assert.ok(plan.maximumSampleError < 1e-12);
});

test("supports tensor degrees", () => {
  const valid = buildElevationPlan({ sourceDegree: [1, 0], targetDegree: [2, 1], coefficients: [2, 4] });
  assert.deepEqual(valid.packedShape, [2, 1]);
  assert.deepEqual(valid.targetShape, [3, 2]);
  assert.deepEqual(valid.transformed, [2, 2, 3, 3, 4, 4]);
  assert.throws(() => buildElevationPlan({
    sourceDegree: [2], targetDegree: [1], coefficients: [1, 2, 3],
  }), /at least the source degree/i);
});

test("the form attaches each message to its own field", () => {
  const draft = { source: "2", target: "3", coefficients: "0.4 -0.15 0.4" };
  assert.deepEqual(readElevationDraft(draft).errors, {});
  // C[1] = 0.4/3 - 0.15*2/3 = 1/30.
  assert.ok(Math.abs(readElevationDraft(draft).plan!.transformed[1] - 1 / 30) < 1e-12);
  assert.deepEqual(Object.keys(readElevationDraft({ ...draft, target: "1" }).errors), ["target"]);
  assert.deepEqual(Object.keys(readElevationDraft({ ...draft, source: "1.5" }).errors), ["source"]);
  const short = readElevationDraft({ ...draft, coefficients: "1 2" });
  assert.equal(short.plan, null);
  assert.match(short.errors.coefficients!, /Enter 3 finite numbers.*are 2 now/);
  // A wrong entry is named, also when the count is right.
  assert.match(readElevationDraft({ ...draft, source: "1", coefficients: "1/3 2" }).errors.coefficients!, /^"1\/3" is not a finite decimal number/);
  assert.match(readElevationDraft({ ...draft, coefficients: "1e400 1 2" }).errors.coefficients!, /^"1e400" is not a finite decimal number/);
  assert.deepEqual(Object.keys(readElevationDraft({ source: "4", target: "4", coefficients: "1e308 1e308 1e308 1e308 1e308" }).errors), []);
  assert.deepEqual(readElevationDraft({ source: "1 1", target: "2", coefficients: "1 2 3 4" }).plan?.targetDegree, [2, 2]);
});

test("an elevated coefficient that cancels is 0, without rounding noise", () => {
  // 0.25 * (-0.3) + 0.75 * 0.1 = 0.
  const { transformed } = buildElevationPlan({ sourceDegree: [1], targetDegree: [4], coefficients: [-0.3, 0.1] });
  assert.equal(transformed[3], 0);
});

test("a small end coefficient keeps its value beside a large one", () => {
  // The first coefficient has weight 1 in the new first coefficient, so elevation copies it.
  assert.equal(buildElevationPlan({ sourceDegree: [1], targetDegree: [2], coefficients: [1e-9, 2000] }).transformed[0], 1e-9);
});
