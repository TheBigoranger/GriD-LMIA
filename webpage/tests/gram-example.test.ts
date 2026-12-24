import assert from "node:assert/strict";
import test from "node:test";

import { buildGramAssembly } from "../src/lib/assembly-plans.ts";
import { bernsteinGramCoefficients, pairFootprint, quadraticGram, rankOneSum } from "../src/lib/gram-example.ts";
import { tensorLabels } from "../src/lib/tensor-elevation.ts";

const closeTo = (actual: number, expected: number, tolerance = 1e-12) => {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `expected ${actual} to be within ${tolerance} of ${expected}`,
  );
};

test("scalar basis [B0^1, B1^1] gives Q00, Q01, Q11 as degree-two coefficients", () => {
  const result = bernsteinGramCoefficients({
    gram: [[0.35, -0.15], [-0.15, 0.35]], basisLabels: [[0], [1]], degree: [1],
    alphaPower: [0], oneMinusAlphaPower: [0],
  });
  [0.35, -0.15, 0.35].forEach((value, index) => closeTo(result.coefficients[index], value));
});

test("the odd one-parameter cubic splits into lower and upper blocks that sum to [1, -2/3, 1/3, 1]", () => {
  const lower = bernsteinGramCoefficients({
    gram: [[1, -1], [-1, 1]], basisLabels: [[0], [1]], degree: [1],
    alphaPower: [0], oneMinusAlphaPower: [1],
  });
  const upper = bernsteinGramCoefficients({
    gram: [[0, 0], [0, 1]], basisLabels: [[0], [1]], degree: [1],
    alphaPower: [1], oneMinusAlphaPower: [0],
  });
  [1, -2 / 3, 1 / 3, 0].forEach((value, index) => closeTo(lower.coefficients[index], value));
  [0, 0, 0, 1].forEach((value, index) => closeTo(upper.coefficients[index], value));
  [1, -2 / 3, 1 / 3, 1].forEach((value, index) =>
    closeTo(lower.coefficients[index] + upper.coefficients[index], value));
});

test("three PSD blocks reproduce the nine Bernstein coefficients of the two-parameter Putinar target", () => {
  const q0 = rankOneSum([{ scale: 1, vector: [-1, 0, 0, 1] }]);
  const q1 = rankOneSum([{ scale: 0.25, vector: [1, 1] }]);
  const base = { alphaPower: [0, 0], oneMinusAlphaPower: [0, 0] };
  const term0 = bernsteinGramCoefficients({ gram: q0, basisLabels: tensorLabels([1, 1]), degree: [1, 1], ...base });
  const term1 = bernsteinGramCoefficients({
    gram: q1, basisLabels: tensorLabels([0, 1]), degree: [0, 1], alphaPower: [1, 0], oneMinusAlphaPower: [1, 0],
  });
  const term2 = bernsteinGramCoefficients({
    gram: q1, basisLabels: tensorLabels([1, 0]), degree: [1, 0], alphaPower: [0, 1], oneMinusAlphaPower: [0, 1],
  });
  for (const term of [term0, term1, term2]) assert.deepEqual(term.targetDegree, [2, 2]);
  const target = [1, 1 / 8, 0, 1 / 8, -1 / 4, 1 / 8, 0, 1 / 8, 1];
  target.forEach((value, index) => closeTo(
    term0.coefficients[index] + term1.coefficients[index] + term2.coefficients[index], value));
  // Label (1,1) receives -1/2 from Q0 and 1/8 from each generator block.
  closeTo(term0.coefficients[4], -1 / 2);
  closeTo(term1.coefficients[4], 1 / 8);
  closeTo(term2.coefficients[4], 1 / 8);
  // Direct fails at that label while the three blocks are PSD: Q0 = v v' has eigenvalues 2, 0, 0, 0.
  assert.ok(target[4] < 0);
  closeTo(q0.reduce((sum, row, index) => sum + row[index], 0), 2);
  closeTo(q1[0][0] * q1[1][1] - q1[0][1] * q1[1][0], 0);
});

test("pair footprints of the four FullBox terms for M = (2, 2) and r = (1, 1) sum to 17 pairs", () => {
  const zero = [0, 0];
  const terms = [
    { degree: [1, 1], alphaPower: zero, oneMinusAlphaPower: zero },
    { degree: [0, 1], alphaPower: [1, 0], oneMinusAlphaPower: [1, 0] },
    { degree: [1, 0], alphaPower: [0, 1], oneMinusAlphaPower: [0, 1] },
    { degree: [0, 0], alphaPower: [1, 1], oneMinusAlphaPower: [1, 1] },
  ].map(pairFootprint);
  assert.deepEqual(terms.map((term) => term.targetDegree), [[2, 2], [2, 2], [2, 2], [2, 2]]);
  assert.deepEqual(terms[0].counts, [1, 1, 1, 1, 2, 1, 1, 1, 1]);
  assert.deepEqual(terms[1].counts, [0, 0, 0, 1, 1, 1, 0, 0, 0]);
  assert.deepEqual(terms[2].counts, [0, 1, 0, 0, 1, 0, 0, 1, 0]);
  assert.deepEqual(terms[3].counts, [0, 0, 0, 0, 1, 0, 0, 0, 0]);
  const total = terms[0].counts.map((_, index) => terms.reduce((sum, term) => sum + term.counts[index], 0));
  assert.deepEqual(total, [1, 2, 1, 2, 5, 2, 1, 2, 1]);
  assert.equal(total.reduce((sum, value) => sum + value, 0), 10 + 3 + 3 + 1);
});

test("for M = (3,3) and r = (2,2) the sparse families have 8 and 9 windows of dimension 4", () => {
  const base = { residualDegree: [3, 3], order: [2, 2], windowSize: 2 };
  const putinar = buildGramAssembly({ family: "sparseputinar", ...base });
  const fullBox = buildGramAssembly({ family: "sparsefullbox", ...base });
  assert.equal(putinar.blocks.length, 8);
  assert.equal(fullBox.blocks.length, 9);
  assert.ok([...putinar.blocks, ...fullBox.blocks].every((block) => block.psdDimension === 4));
  assert.equal(putinar.targetLabels.length, 25);
  assert.equal(fullBox.targetLabels.length, 25);
  const perTerm = (blocks: typeof putinar.blocks) => {
    const counts = new Map<string, number>();
    for (const block of blocks) counts.set(block.generator, (counts.get(block.generator) ?? 0) + 1);
    return [...counts.values()];
  };
  assert.deepEqual(perTerm(putinar.blocks), [4, 2, 2]);
  assert.deepEqual(perTerm(fullBox.blocks), [4, 2, 2, 1]);
  const dense = (family: "putinar" | "fullbox") => buildGramAssembly({ family, ...base })
    .blocks.map((block) => block.psdDimension);
  assert.deepEqual(dense("putinar"), [9, 6, 6]);
  assert.deepEqual(dense("fullbox"), [9, 6, 6, 4]);
});

test("at window one SparsePutinar keeps 21 one-label blocks over 25 identities", () => {
  const base = { residualDegree: [3, 3], order: [2, 2], windowSize: 1 };
  const putinar = buildGramAssembly({ family: "sparseputinar", ...base });
  assert.equal(putinar.blocks.length, 21);
  assert.equal(putinar.blocks.length + putinar.targetLabels.length, 46);
});

test("alpha^2 - alpha + 0.35 has a PSD Gram pair exactly for 0 <= q1 <= 0.4", () => {
  // Matching C[1] = Q01 + q1/2 fixes Q01 = -0.15 - q1/2. The eigenvalues of [a b; b a] are a - |b| and a + |b|.
  const free = quadraticGram(0.35, 0);
  closeTo(free.offDiagonal, -0.15);
  closeTo(free.eigenvalues[0], 0.2);
  closeTo(free.eigenvalues[1], 0.5);
  assert.equal(free.feasible, true);
  const edge = quadraticGram(0.35, 0.4);
  // The readout prints this number, so rounding noise must not show up as a negative eigenvalue.
  assert.equal(edge.eigenvalues[0], 0);
  assert.equal(edge.feasible, true);
  assert.equal(quadraticGram(0.35, 0.5).feasible, false);
  assert.equal(quadraticGram(0.35, -0.05).feasible, false);
});
