import assert from "node:assert/strict";
import test from "node:test";

import {
  buildCertificateShape, buildElevation, buildTensor, combinationRows,
  elevateBernstein, parseRateBounds,
} from "../src/lib/manual-explorers.ts";

test("enumerates tensor and rate rows with the last axis fastest", () => {
  assert.deepEqual(combinationRows([[0, 1], [10, 20]]), [[0, 10], [0, 20], [1, 10], [1, 20]]);
  assert.deepEqual(parseRateBounds("-1 2; -3 5").vertices, [[-1, -3], [-1, 5], [2, -3], [2, 5]]);
  assert.equal(parseRateBounds("-1 1; -2 2; 0 4").vertices.length, 8);
  assert.deepEqual(parseRateBounds("3 3").vertices, [[3]]);
  assert.deepEqual(parseRateBounds("1 1; -3 5").vertices, [[1, -3], [1, 5]]);
});

test("rejects malformed or adversarial rate inputs", () => {
  assert.throws(() => parseRateBounds(""), /one to three/i);
  assert.throws(() => parseRateBounds("2 -1"), /lower/i);
  assert.throws(() => parseRateBounds("0 1; 0 1; 0 1; 0 1"), /one to three/i);
  assert.throws(() => parseRateBounds("0 Infinity"), /finite/i);
});

test("degree elevation preserves endpoints, samples, zero increment, and composition", () => {
  assert.deepEqual(elevateBernstein([1, 2, 6], 0), [1, 2, 6]);
  assert.deepEqual(elevateBernstein([0, 1], 1), [0, 0.5, 1]);
  const once = elevateBernstein([1, -2, 4], 2);
  const repeated = elevateBernstein(elevateBernstein([1, -2, 4], 1), 1);
  assert.deepEqual(once, repeated);
  assert.equal(once[0], 1);
  assert.equal(once.at(-1), 4);
  assert.ok(buildElevation("1 -2 4", 4).maximumSampleError < 1e-12);
  assert.throws(() => buildElevation("1 nope", 1), /finite/i);
  assert.throws(() => elevateBernstein([1], -1), /0 to 8/i);
});

test("elevation reports the coefficient test beside the true minimum of the curve", () => {
  // Hand elevation of (0.4, -0.15, 0.4): the inner entries become 0.4/3 - 0.15*2/3 = 1/30.
  const once = buildElevation("0.4 -0.15 0.4", 1);
  once.elevated.forEach((value, index) => {
    assert.ok(Math.abs(value - [0.4, 1 / 30, 1 / 30, 0.4][index]) < 1e-12);
  });
  assert.ok(Math.abs(once.minimum - 1 / 30) < 1e-12);
  assert.ok(Math.abs(once.curveMinimum.y - 0.125) < 1e-12);
  assert.equal(once.verdict, "passes");

  const before = buildElevation("0.4 -0.15 0.4", 0);
  assert.equal(before.minimum, -0.15);
  assert.equal(before.verdict, "inconclusive");

  // (1, -1, 3) becomes (1, -1/3, 1/3, 3) and then (1, 0, 0, 1, 3).
  assert.equal(buildElevation("1 -1 3", 1).verdict, "inconclusive");
  assert.equal(buildElevation("1 -1 3", 2).verdict, "passes");
  // Rounding must not print as a negative minimum beside "passes".
  assert.equal(buildElevation("1 -1 3", 2).minimum, 0);
  assert.equal(buildElevation("0.4 -0.2 0.4", 1).minimum, 0);
  // (1, -2, 4) is (1 - 3a)^2, whose minimum 0 lies between the samples.
  assert.equal(buildElevation("1 -2 4", 0).curveMinimum.y, 0);
  // The last coefficient is the value at the right end, so the violation is real.
  assert.equal(buildElevation("2 1 -0.1", 8).verdict, "negative");
  // (1, -1, 1) is (1 - 2a)^2, which touches zero.
  assert.equal(buildElevation("1 -1 1", 8).verdict, "touches");
});

test("elevation rejects rows that cannot be drawn", () => {
  assert.throws(() => buildElevation("1e308 -1e308", 2), /finite plot range/i);
  assert.equal(buildElevation("1 2 3 4 5 6 7 8 9", 8).elevated.length, 17);
  assert.throws(() => buildElevation("1 2 3 4 5 6 7 8 9 10", 1), /at most 9/i);
});

test("reports tensor counts, paths, and last-axis-fastest selections", () => {
  const model = buildTensor([3, 2], 2);
  assert.equal(model.nodeCount, 6);
  assert.equal(model.cellCount, 2);
  assert.equal(model.coefficientsPerCell, 9);
  assert.deepEqual(model.cells, [[1, 1], [2, 1]]);
  assert.deepEqual(model.labels.slice(0, 4), [[0, 0], [0, 1], [0, 2], [1, 0]]);
  assert.throws(() => buildTensor([1], 2), /2 to 8/i);
});

test("matches direct and Polya coefficient-test shapes", () => {
  const common = { cells: 2, nPar: 1, degree: 2, rateRows: 1, matrixSize: 2, mode: "semidefinite" as const };
  assert.equal(buildCertificateShape({ ...common, selector: "direct", order: 0 }).totalConstraints, 6);
  assert.equal(buildCertificateShape({ ...common, selector: "polya", order: 1 }).totalConstraints, 8);
  assert.equal(buildCertificateShape({ ...common, selector: "direct", order: 0, mode: "elementwise", matrixSize: 4 }).totalConstraints, 6);
});

test("matches one-dimensional even, odd, and order-zero Markov-Lukacs shapes", () => {
  const common = { selector: "putinar" as const, cells: 2, nPar: 1, rateRows: 1, matrixSize: 2, mode: "semidefinite" as const };
  const even = buildCertificateShape({ ...common, degree: 2, order: 1 });
  assert.deepEqual([even.psdBlocks, even.coefficientIdentities, even.totalConstraints], [4, 6, 10]);
  const odd = buildCertificateShape({ ...common, cells: 1, degree: 3, order: 1 });
  assert.deepEqual([odd.psdBlocks, odd.coefficientIdentities], [2, 4]);
  const zero = buildCertificateShape({ ...common, cells: 1, degree: 0, order: 0 });
  assert.deepEqual([zero.psdBlocks, zero.coefficientIdentities, zero.blocks.length], [1, 1, 1]);
});

test("matches multivariate Putinar and full-box source fixtures", () => {
  const common = { cells: 1, nPar: 2, degree: 3, rateRows: 1, order: 2, matrixSize: 2, mode: "semidefinite" as const };
  const putinar = buildCertificateShape({ ...common, selector: "putinar" });
  assert.deepEqual([putinar.psdBlocks, putinar.coefficientIdentities, putinar.totalConstraints], [3, 25, 28]);
  const full = buildCertificateShape({ ...common, selector: "fullbox" });
  assert.deepEqual([full.psdBlocks, full.coefficientIdentities, full.totalConstraints], [4, 25, 29]);
  assert.deepEqual(full.blocks.map((block) => block.dimension), [18, 12, 12, 8]);

  const orderZero = buildCertificateShape({ ...common, selector: "fullbox", degree: 0, order: 0 });
  assert.deepEqual([orderZero.blocks.length, orderZero.totalConstraints], [1, 2]);
});

test("matches sparse full-box sliding-window shapes and canonical endpoints", () => {
  const scalar1d = { selector: "sparsefullbox" as const, cells: 1, nPar: 1,
    degree: 4, rateRows: 1, order: 2, matrixSize: 1, mode: "semidefinite" as const };
  const sparse = buildCertificateShape({ ...scalar1d, bandWidth: 2 });
  assert.deepEqual(
    [sparse.effectiveSelector, sparse.psdBlocks, sparse.coefficientIdentities, sparse.totalConstraints],
    ["sparsefullbox", 3, 5, 8],
  );
  assert.deepEqual(sparse.blocks.map((block) => block.dimension), [2, 2, 2]);
  assert.deepEqual(sparse.blocks.map((block) => block.label), [
    "S₀ Gram block 1", "S₀ Gram block 2", "α(1−α) S₁ Gram block 1",
  ]);

  const direct = buildCertificateShape({ ...scalar1d, bandWidth: 1 });
  assert.deepEqual(
    [direct.effectiveSelector, direct.coefficientTests, direct.psdBlocks, direct.totalConstraints],
    ["direct", 5, 0, 5],
  );
  const dense = buildCertificateShape({ ...scalar1d, bandWidth: 3 });
  assert.deepEqual(
    [dense.effectiveSelector, dense.psdBlocks, dense.coefficientIdentities],
    ["fullbox", 2, 5],
  );
  assert.deepEqual(dense.blocks.map((block) => block.dimension), [3, 2]);
});

test("matches tensor and higher-order sparse full-box fixtures", () => {
  const tensor = buildCertificateShape({ selector: "sparsefullbox", cells: 1,
    nPar: 2, degree: 4, rateRows: 1, order: 2, bandWidth: 2, matrixSize: 1,
    mode: "semidefinite" });
  assert.deepEqual([tensor.psdBlocks, tensor.coefficientIdentities, tensor.totalConstraints], [9, 25, 34]);
  assert.ok(tensor.blocks.every((block) => block.dimension === 4));

  const degree6 = { selector: "sparsefullbox" as const, cells: 1, nPar: 1,
    degree: 6, rateRows: 1, order: 3, matrixSize: 1, mode: "semidefinite" as const };
  const width2 = buildCertificateShape({ ...degree6, bandWidth: 2 });
  const width3 = buildCertificateShape({ ...degree6, bandWidth: 3 });
  assert.deepEqual([width2.psdBlocks, width2.coefficientIdentities], [5, 7]);
  assert.deepEqual(width2.blocks.map((block) => block.dimension), [2, 2, 2, 2, 2]);
  assert.deepEqual([width3.psdBlocks, width3.coefficientIdentities], [3, 7]);
  assert.deepEqual(width3.blocks.map((block) => block.dimension), [3, 3, 3]);
});

test("matches SparsePutinar defaults, intermediate windows, and endpoints", () => {
  const scalar = { selector: "sparseputinar" as const, cells: 1, nPar: 1,
    degree: 4, rateRows: 1, order: 2, matrixSize: 1, mode: "semidefinite" as const };
  const sparse = buildCertificateShape(scalar);
  assert.deepEqual(
    [sparse.effectiveSelector, sparse.cliqueSize, sparse.psdBlocks, sparse.coefficientIdentities, sparse.totalConstraints],
    ["sparseputinar", 2, 3, 5, 8],
  );
  assert.deepEqual(sparse.blocks.map((block) => block.dimension), [2, 2, 2]);

  const direct = buildCertificateShape({ ...scalar, cliqueSize: 1 });
  assert.deepEqual([direct.effectiveSelector, direct.coefficientTests, direct.psdBlocks], ["direct", 5, 0]);
  const dense = buildCertificateShape({ ...scalar, cliqueSize: 3 });
  assert.deepEqual([dense.effectiveSelector, dense.psdBlocks, dense.coefficientIdentities], ["putinar", 2, 5]);
  assert.deepEqual(dense.blocks.map((block) => block.dimension), [3, 2]);

  const odd = buildCertificateShape({ ...scalar, degree: 3, cliqueSize: 2 });
  assert.deepEqual([odd.psdBlocks, odd.coefficientIdentities], [4, 6]);
  assert.deepEqual(odd.blocks.map((block) => block.dimension), [2, 2, 2, 2]);
});

test("matches multidimensional and anisotropic SparsePutinar windows", () => {
  const scalar = buildCertificateShape({ selector: "sparseputinar", cells: 1, nPar: 2,
    degree: 4, rateRows: 1, order: 2, cliqueSize: 1, matrixSize: 1,
    mode: "semidefinite" });
  assert.deepEqual(
    [scalar.effectiveSelector, scalar.psdBlocks, scalar.coefficientIdentities],
    ["sparseputinar", 21, 25],
  );
  assert.ok(scalar.blocks.every((block) => block.dimension === 1));

  const width2 = buildCertificateShape({ selector: "sparseputinar", cells: 1, nPar: 2,
    degree: 4, rateRows: 1, order: 2, cliqueSize: 2, matrixSize: 1,
    mode: "semidefinite" });
  assert.deepEqual([width2.psdBlocks, width2.coefficientIdentities], [8, 25]);
  assert.ok(width2.blocks.every((block) => block.dimension === 4));

  const anisotropic = buildCertificateShape({ selector: "sparseputinar", cells: 1, nPar: 2,
    degree: [2, 6], rateRows: 1, order: [1, 3], cliqueSize: 2, matrixSize: 1,
    mode: "semidefinite" });
  assert.deepEqual(anisotropic.targetDegree, [2, 6]);
  assert.deepEqual(anisotropic.blocks.map((block) => block.dimension), [4, 4, 4, 2, 2, 2, 4, 4]);

  const zeroAxis = buildCertificateShape({ selector: "sparseputinar", cells: 1, nPar: 2,
    degree: [0, 4], rateRows: 1, order: [0, 2], cliqueSize: 2, matrixSize: 1,
    mode: "semidefinite" });
  assert.deepEqual(
    [zeroAxis.targetDegree, zeroAxis.psdBlocks, zeroAxis.coefficientIdentities, zeroAxis.totalConstraints],
    [[0, 4], 3, 5, 8],
  );
  assert.deepEqual(zeroAxis.blocks.map((block) => block.dimension), [2, 2, 2]);
  assert.ok(zeroAxis.blocks.every((block) => block.gramDegree[0] === 0));
});

test("counts independent SparsePutinar copies and rejects bad clique inputs", () => {
  const entrywise = buildCertificateShape({ selector: "sparseputinar", cells: 2, nPar: 2,
    degree: 4, rateRows: 4, order: 2, cliqueSize: 2, matrixSize: 3,
    mode: "elementwise" });
  assert.equal(entrywise.copies, 72);
  assert.equal(entrywise.psdBlocks, 576);
  assert.equal(entrywise.coefficientIdentities, 1800);
  assert.ok(entrywise.blocks.every((block) => block.dimension === 4));

  assert.throws(() => buildCertificateShape({ selector: "sparseputinar", cells: 1, nPar: 1,
    degree: 4, rateRows: 1, order: 2, cliqueSize: 0, matrixSize: 1,
    mode: "semidefinite" }), /CliqueSize b.*1 to 9/i);
  assert.throws(() => buildCertificateShape({ selector: "sparseputinar", cells: 1, nPar: 2,
    degree: 4, rateRows: 1, order: 1, cliqueSize: 2, matrixSize: 1,
    mode: "semidefinite" }), /at least 2/i);
});

test("counts independent sparse certificates and rejects malformed widths or orders", () => {
  const shape = buildCertificateShape({ selector: "sparsefullbox", cells: 2,
    nPar: 1, degree: 4, rateRows: 2, order: 2, bandWidth: 2, matrixSize: 2,
    mode: "elementwise" });
  assert.equal(shape.copies, 16);
  assert.equal(shape.psdBlocks, 48);
  assert.equal(shape.coefficientIdentities, 80);
  assert.ok(shape.blocks.every((block) => block.dimension === 2));

  assert.throws(() => buildCertificateShape({ selector: "sparsefullbox", cells: 1,
    nPar: 1, degree: 4, rateRows: 1, order: 2, bandWidth: 0, matrixSize: 1,
    mode: "semidefinite" }), /BandWidth w.*1 to 9/i);
  assert.throws(() => buildCertificateShape({ selector: "sparsefullbox", cells: 1,
    nPar: 2, degree: 4, rateRows: 1, order: 1, bandWidth: 2, matrixSize: 1,
    mode: "semidefinite" }), /at least 2/i);
});

test("counts independent elementwise certificates per matrix entry", () => {
  const shape = buildCertificateShape({ selector: "fullbox", cells: 2, nPar: 2, degree: 2,
    rateRows: 4, order: 1, matrixSize: 3, mode: "elementwise" });
  assert.equal(shape.copies, 72);
  assert.equal(shape.psdBlocks, 288);
  assert.equal(shape.coefficientIdentities, 648);
  assert.ok(shape.blocks.every((block) => block.dimension <= 4));
  assert.throws(() => buildCertificateShape({ selector: "putinar", cells: 1, nPar: 2, degree: 4,
    rateRows: 1, order: 1, matrixSize: 1, mode: "semidefinite" }), /at least 2/i);
  assert.equal(buildCertificateShape({ selector: "direct", cells: 1, nPar: 2, degree: 1,
    rateRows: 2, order: 0, matrixSize: 1, mode: "semidefinite" }).copies, 2);
  assert.throws(() => buildCertificateShape({ selector: "direct", cells: 1, nPar: 2, degree: 1,
    rateRows: 5, order: 0, matrixSize: 1, mode: "semidefinite" }), /between 1 and 4 distinct rhodiff vertices/i);
});
