import assert from "node:assert/strict";
import test from "node:test";

import { readElevationDraft, readGramDraft } from "../src/lib/assembly-plans.ts";
import { parseCoefficients } from "../src/lib/bernstein.ts";
import { initialCertificateDraft, readCertificateDraft } from "../src/lib/certificate-form.ts";
import { parseRateBounds } from "../src/lib/manual-explorers.ts";

test("every number field reads full-width characters, Chinese commas, and a typeset minus", () => {
  assert.deepEqual(parseCoefficients("1，2、－３．５"), [1, 2, -3.5]);
  assert.deepEqual(parseCoefficients("［−1，2］"), [-1, 2]);
  assert.deepEqual(parseRateBounds("−1 1；－３，５").bounds, [[-1, 1], [-3, 5]]);

  const elevation = readElevationDraft({ source: "１", target: "２", coefficients: "−1，3" });
  assert.deepEqual(elevation.errors, {});
  assert.deepEqual(elevation.plan?.transformed, [-1, 1, 3]);

  const gram = readGramDraft({ family: "sparseputinar", axes: 1, degree: "４", order: "３", window: "２" });
  assert.deepEqual(gram.errors, {});
  assert.equal(gram.call, "L.useSpPut(2, 3)");

  const certificate = readCertificateDraft("putinar", { ...initialCertificateDraft, degree: "３", order: "２", rates: true, rateBounds: "－１ １" });
  assert.deepEqual(certificate.errors, {});
  assert.equal(certificate.result?.call, "selected = L.usePutinar(2);");
});

test("a superscript is refused, because 10² does not mean 102", () => {
  assert.throws(() => parseCoefficients("10²"), /finite number/i);
});
