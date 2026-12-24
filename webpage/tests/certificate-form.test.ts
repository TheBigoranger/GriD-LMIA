import assert from "node:assert/strict";
import test from "node:test";

import { certificateFields, initialCertificateDraft, readCertificateDraft } from "../src/lib/certificate-form.ts";

const draft = initialCertificateDraft;

test("each certificate shows only the settings that it uses", () => {
  assert.deepEqual(certificateFields, {
    direct: [], polya: ["increment"], putinar: ["order"], fullbox: ["order"],
    sparseputinar: ["window", "order"], sparsefullbox: ["window", "order"],
  });
});

test("text in a setting of another certificate leaves this one alone", () => {
  assert.deepEqual(readCertificateDraft("direct", { ...draft, order: "x", window: "q", increment: "?" }).errors, {});
  assert.deepEqual(readCertificateDraft("fullbox", { ...draft, window: "q" }).errors, {});
  assert.deepEqual(readCertificateDraft("polya", { ...draft, order: "x" }).errors, {});
});

test("invalid input gives a message for its own field and hides the result", () => {
  const cases = [
    ["direct", { degree: "abc" }, "degree", /0 to 8/],
    ["direct", { cells: "" }, "cells", /1 to 12/],
    ["direct", { nPar: "4" }, "nPar", /1 to 3/],
    ["direct", { matrixSize: "1.5" }, "matrixSize", /1 to 4/],
    ["polya", { increment: "x" }, "increment", /0 to 8/],
    ["putinar", { degree: "4", order: "1" }, "order", /from 2 to 8/],
    ["sparseputinar", { window: "0" }, "window", /1 to 9/],
    ["direct", { rates: true, rateBounds: "2 1" }, "rateBounds", /lower ≤ upper/],
    ["direct", { rates: true, nPar: "2", rateBounds: "-1 1" }, "rateBounds", /2 rows/],
  ] as const;
  for (const [selector, change, field, message] of cases) {
    const reading = readCertificateDraft(selector, { ...draft, ...change });
    assert.equal(reading.result, null, field);
    assert.deepEqual(Object.keys(reading.errors), [field]);
    assert.match(reading.errors[field]!, message);
  }
  assert.match(readCertificateDraft("direct", { ...draft, degree: "" , cells: "0" }).errors.cells!, /1 to 12/);
});

test("a blank order means the minimum order, as in the MATLAB call", () => {
  // One parameter: floor(3/2) = 1. Two parameters: ceil(3/2) = 2.
  assert.match(readCertificateDraft("putinar", { ...draft, degree: "3" }).result!.transcript, /selected = L\.usePutinar\(\);/);
  assert.deepEqual(readCertificateDraft("putinar", { ...draft, degree: "3" }).result!.shape.blocks.map((block) => block.dimension), [4, 4]);
  assert.deepEqual(readCertificateDraft("putinar", { ...draft, degree: "3", nPar: "2" }).result!.shape.blocks.map((block) => block.dimension), [18, 12, 12]);
});

// numel(selected.Constraints) printed by the generated transcript in MATLAB R2026b with YALMIP.
const captured: [Parameters<typeof readCertificateDraft>[0], Partial<typeof draft>, number][] = [
  ["direct", {}, 6],
  ["polya", {}, 8],
  ["putinar", {}, 10],
  ["sparseputinar", {}, 10],
  ["sparsefullbox", {}, 10],
  ["fullbox", {}, 10],
  ["direct", { cells: "5" }, 15],
  ["direct", { mode: "elementwise" }, 6],
  ["polya", { increment: "3", nPar: "2" }, 72],
  ["putinar", { degree: "4", order: "3" }, 18],
  ["fullbox", { nPar: "2", degree: "3", mode: "elementwise" }, 232],
  ["sparseputinar", { degree: "4", window: "1" }, 10],
  ["sparseputinar", { nPar: "2", window: "1" }, 34],
  ["sparsefullbox", { nPar: "2", degree: "3", window: "2" }, 68],
  ["sparsefullbox", { nPar: "2", window: "1", order: "2" }, 18],
  ["direct", { rates: true, rateBounds: "[-1 1]" }, 12],
  ["fullbox", { rates: true, nPar: "2", rateBounds: "-1 1; 0 0", degree: "1" }, 52],
  ["putinar", { rates: true, nPar: "2", rateBounds: "-1 1\n-2 3", cells: "1" }, 48],
  ["direct", { rates: true, degree: "0" }, 4],
  ["putinar", { degree: "0", cells: "1" }, 2],
  ["fullbox", { nPar: "3", degree: "1", cells: "1" }, 35],
  ["direct", { nPar: "2", cells: "3" }, 27],
];

test("the generated transcript stores the displayed number of constraints", () => {
  for (const [selector, change, constraints] of captured) {
    const { result } = readCertificateDraft(selector, { ...draft, ...change });
    const label = `${selector} ${JSON.stringify(change)}`;
    assert.equal(result?.shape.totalConstraints, constraints, label);
    assert.ok(result?.transcript.endsWith("constraints = numel(selected.Constraints)"), label);
  }
});

test("the transcript repeats the inputs of the reader", () => {
  assert.equal(readCertificateDraft("sparsefullbox", { ...draft, cells: "3", nPar: "2", degree: "3", order: "2", window: "2", mode: "elementwise" }).result!.transcript, [
    "yalmip('clear')",
    "grid = {linspace(0, 1, 4), [0 1]};",
    "P = pdvar(2, 2, grid, \"full\", Degree=3);",
    "L = P >= 0;",
    "selected = L.useSpBox(2, 2);",
    "constraints = numel(selected.Constraints)",
  ].join("\n"));
  assert.equal(readCertificateDraft("direct", { ...draft, rates: true, rateBounds: "[-1 2]" }).result!.transcript, [
    "yalmip('clear')",
    "grid = {[0 0.5 1]};",
    'P = pdvar(2, grid, "symmetric", Degree=2, RateBounds=[-1 2]);',
    "L = rhodiff(P) + P >= 0;",
    "selected = L;",
    "constraints = numel(selected.Constraints)",
  ].join("\n"));
});
