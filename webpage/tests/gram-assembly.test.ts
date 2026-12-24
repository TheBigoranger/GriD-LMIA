import assert from "node:assert/strict";
import test from "node:test";

import {
  buildGramAssembly,
  gramIdentity,
  gramTerms,
  readGramDraft,
  type GramFamily,
} from "../src/lib/assembly-plans.ts";
import { buildCertificateShape } from "../src/lib/manual-explorers.ts";

test("groups diagonal and paired off-diagonal contributions for z=[B0^1,B1^1]", () => {
  const model = buildGramAssembly({ family: "fullbox", residualDegree: [2], order: [1] });

  assert.deepEqual(model.targetLabels, [[0], [1], [2]]);
  assert.deepEqual(model.blocks[0].map, [
    { target: [0], kind: "diagonal", pair: [[0], [0]], weight: 1 },
    { target: [1], kind: "paired off-diagonal", pair: [[0], [1]], weight: 1 },
    { target: [2], kind: "diagonal", pair: [[1], [1]], weight: 1 },
  ]);
  assert.equal(model.blocks[0].psdDimension, 2);
  assert.deepEqual(model.blocks.map((block) => block.generatorPowers), [
    { alpha: [0], oneMinusAlpha: [0] },
    { alpha: [1], oneMinusAlpha: [1] },
  ]);
  assert.deepEqual(model.blocks.map((block) => [block.name, block.generator]), [["Q₀", "1"], ["Q₁", "α(1−α)"]]);
});

test("matches the one-dimensional odd endpoint-weighted parity specification", () => {
  const model = buildGramAssembly({ family: "putinar", residualDegree: [3], order: [2] });

  assert.deepEqual(model.targetDegree, [5]);
  assert.equal(model.targetLabels.length, 6);
  assert.deepEqual(model.blocks.map((block) => block.generatorPowers), [
    { alpha: [0], oneMinusAlpha: [1] },
    { alpha: [1], oneMinusAlpha: [0] },
  ]);
  assert.deepEqual(model.blocks.map((block) => block.generator), ["1−α", "α"]);
  assert.deepEqual(model.blocks.map((block) => block.psdDimension), [3, 3]);
  assert.deepEqual(model.blocks[0].map[0], {
    target: [0], kind: "diagonal", pair: [[0], [0]], weight: 1,
  });
  assert.deepEqual(model.blocks[1].map[0], {
    target: [1], kind: "diagonal", pair: [[0], [0]], weight: 0.2,
  });
});

test("only one term separates the two sparse families for M=(3,3), r=(2,2), w=2", () => {
  const input = { residualDegree: [3, 3], order: [2, 2], windowSize: 2 };
  const names = (family: GramFamily) =>
    [...new Set(buildGramAssembly({ family, ...input }).blocks.map((block) => block.name))].sort();
  assert.deepEqual(names("sparseputinar"), ["Q₀", "Q₁", "Q₂"]);
  assert.deepEqual(names("sparsefullbox"), ["Q₀", "Q₁", "Q₁₂", "Q₂"]);
});

// Constraint counts were read from numel(selected.Constraints) in MATLAB R2026b on one cell.
// Columns: family, degree, order, window, constraints, state stored by pdlmi.
const matlabCounts: [GramFamily, number[], number[], number, number, string][] = [
  ["fullbox", [1], [0], 2, 4, "fullbox"],
  ["sparseputinar", [1], [0], 2, 4, "putinar"],
  ["sparseputinar", [4], [2], 1, 5, "direct"],
  ["sparseputinar", [4], [2], 2, 8, "sparseputinar"],
  ["sparseputinar", [4], [2], 3, 7, "putinar"],
  ["sparsefullbox", [4], [2], 1, 5, "direct"],
  ["sparsefullbox", [4], [2], 9, 7, "fullbox"],
  ["sparsefullbox", [2, 2], [1, 1], 1, 9, "direct"],
  ["sparseputinar", [2, 2], [1, 1], 1, 17, "sparseputinar"],
  ["sparseputinar", [3, 3], [2, 2], 2, 33, "sparseputinar"],
  ["sparsefullbox", [3, 3], [2, 2], 2, 34, "sparsefullbox"],
  ["putinar", [3, 3], [2, 2], 2, 28, "putinar"],
  ["fullbox", [3, 3], [2, 2], 2, 29, "fullbox"],
];

test("window endpoints and constraint counts agree with pdlmi", () => {
  for (const [family, residualDegree, order, windowSize, constraints, state] of matlabCounts) {
    const label = `${family} M=${residualDegree} r=${order} w=${windowSize}`;
    const model = buildGramAssembly({ family, residualDegree, order, windowSize });
    assert.equal(model.effectiveFamily, state, label);
    assert.equal(model.blocks.length + model.targetLabels.length, constraints, label);
    if (state === "direct") assert.deepEqual(model.targetDegree, residualDegree, label);
    // The certificate calculator on the same site must tell the same story.
    const shape = buildCertificateShape({
      selector: family, cells: 1, nPar: order.length, degree: residualDegree, rateRows: 1, order,
      matrixSize: 1, mode: "semidefinite", cliqueSize: windowSize, bandWidth: windowSize,
    });
    assert.equal(shape.totalConstraints, constraints, label);
    assert.equal(shape.effectiveSelector, state, label);
  }
});

test("accepts residual degrees 4 to 8 at the minimum order and rejects a smaller order", () => {
  for (const degree of [4, 5, 6, 7, 8]) {
    assert.deepEqual(readGramDraft({ family: "putinar", axes: 1, degree: `${degree}`, order: "", window: "2" }).model?.order, [Math.floor(degree / 2)]);
  }
  assert.throws(() => buildGramAssembly({ family: "putinar", residualDegree: [8], order: [3] }), /Order must be at least 4 for this degree/);
  for (const degree of ["4.5", ""]) {
    assert.deepEqual(Object.keys(readGramDraft({ family: "putinar", axes: 1, degree, order: "", window: "2" }).errors), ["degree"]);
  }
});

test("a dense family ignores the window", () => {
  assert.doesNotThrow(() => buildGramAssembly({ family: "putinar", residualDegree: [2], order: [1], windowSize: Number.NaN }));
  assert.throws(() => buildGramAssembly({ family: "sparseputinar", residualDegree: [2], order: [1], windowSize: 0 }), /window/i);
});

test("the Gram matrices of M=2, r=1 carry the target label of every entry", () => {
  const [q0, q1] = gramTerms(buildGramAssembly({ family: "fullbox", residualDegree: [2], order: [1] }));
  // B_a^1 B_b^1 = B_{a+b}^2 times 1, 1/2, 1 and alpha(1-alpha) = B_1^2 / 2.
  assert.deepEqual(q0.entries.map((row) => row.map((entry) => entry.target)), [[[0], [1]], [[1], [2]]]);
  assert.deepEqual(q0.entries.map((row) => row.map((entry) => entry.weight)), [[1, 0.5], [0.5, 1]]);
  assert.deepEqual(q1.entries.map((row) => row.map((entry) => [entry.target, entry.weight])), [[[[1], 0.5]]]);
});

test("a sparse Gram matrix counts the windows that cover each entry", () => {
  const [q0, q1] = gramTerms(buildGramAssembly({ family: "sparsefullbox", residualDegree: [4], order: [2], windowSize: 2 }));
  // Windows {0,1} and {1,2} share the diagonal entry (1,1) and leave the corner (0,2) empty.
  assert.deepEqual(q0.entries.map((row) => row.map((entry) => entry.windows)), [[1, 1, 0], [1, 2, 1], [0, 1, 1]]);
  assert.equal(q0.windowCount, 2);
  assert.deepEqual(q0.windowShape, [2]);
  assert.deepEqual(q1.entries.map((row) => row.map((entry) => entry.windows)), [[1, 1], [1, 1]]);
});

test("one identity lists each Gram entry once and doubles the off-diagonal weight", () => {
  const dense = buildGramAssembly({ family: "fullbox", residualDegree: [2], order: [1] });
  assert.deepEqual(gramIdentity(dense, [1]), [
    { name: "Q₀", pair: [[0], [1]], weight: 1 },
    { name: "Q₁", pair: [[0], [0]], weight: 0.5 },
  ]);
  // Window side one reaches the labels 2a, 2a+e1 and 2a+e2, so (1,1) stays empty.
  const single = buildGramAssembly({ family: "sparseputinar", residualDegree: [2, 2], order: [1, 1], windowSize: 1 });
  assert.deepEqual(gramIdentity(single, [1, 1]), []);
  // Overlapping windows add up inside one entry, which is listed once.
  const sparse = buildGramAssembly({ family: "sparsefullbox", residualDegree: [4], order: [2], windowSize: 2 });
  assert.deepEqual(gramIdentity(sparse, [2]).map((item) => [item.name, item.pair]), [["Q₀", [[1], [1]]], ["Q₁", [[0], [1]]]]);
});

test("the form attaches each message to its own field", () => {
  const draft = { family: "sparseputinar" as GramFamily, axes: 1, degree: "4", order: "", window: "2" };
  const valid = readGramDraft(draft);
  assert.deepEqual(valid.errors, {});
  assert.deepEqual(valid.model?.order, [2]);
  assert.deepEqual(Object.keys(readGramDraft({ ...draft, window: "0" }).errors), ["window"]);
  assert.deepEqual(Object.keys(readGramDraft({ ...draft, order: "1" }).errors), ["order"]);
  assert.match(readGramDraft({ ...draft, order: "1" }).errors.order!, /at least 2/);
  assert.deepEqual(Object.keys(readGramDraft({ ...draft, degree: "x", order: "1" }).errors), ["degree"]);
  assert.deepEqual(readGramDraft({ ...draft, family: "fullbox", window: "oops" }).errors, {});
  assert.deepEqual(readGramDraft({ ...draft, family: "fullbox", degree: "1", order: "0" }).errors, {});
  assert.deepEqual(readGramDraft({ ...draft, axes: 2, degree: "3 1" }).model?.order, [2, 1]);
  assert.deepEqual(readGramDraft({ ...draft, axes: 2, degree: "2" }).model?.residualDegree, [2, 2]);
  // One parameter: degree 8 and its minimum order 4 are both allowed.
  assert.deepEqual(readGramDraft({ ...draft, degree: "8", order: "4" }).errors, {});
  assert.equal(readGramDraft({ ...draft, window: "0" }).model, null);
});

test("the printed MATLAB call is built from the numbers that were read", () => {
  const draft = { family: "putinar" as GramFamily, axes: 2, degree: "2", order: "", window: "2" };
  const call = (change: Partial<typeof draft>) => readGramDraft({ ...draft, ...change }).call;
  assert.equal(call({}), "L.usePutinar()");
  // MATLAB rejects L.usePutinar(1 2) and reads L.useSpBox(2, 1,2) as three inputs.
  assert.equal(call({ order: "1 2" }), "L.usePutinar([1 2])");
  assert.equal(call({ order: " 1 , 2 ", family: "sparsefullbox" }), "L.useSpBox(2, [1 2])");
  assert.equal(call({ order: "2", family: "sparseputinar", window: " 0x1 " }), "L.useSpPut(1, 2)");
  assert.equal(call({ family: "fullbox", axes: 1, order: "02" }), "L.useFullBox(2)");
  assert.equal(call({ order: "0" }), "");
});
