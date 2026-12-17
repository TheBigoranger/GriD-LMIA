import { tensorLabels } from "./tensor-elevation.ts";

function binomial(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  const r = Math.min(k, n - k);
  let value = 1;
  for (let index = 1; index <= r; index += 1) value *= (n - r + index) / index;
  return value;
}

export interface GramCoefficients {
  targetDegree: number[];
  labels: number[][];
  coefficients: number[];
}

/**
 * Normalized Bernstein coefficients of alpha^p (1-alpha)^q Z' Q Z, where Z collects the
 * tensor Bernstein basis of degree d on the listed labels. Scalar Gram blocks only.
 */
export function bernsteinGramCoefficients(input: {
  gram: readonly (readonly number[])[];
  basisLabels: readonly (readonly number[])[];
  degree: readonly number[];
  alphaPower: readonly number[];
  oneMinusAlphaPower: readonly number[];
}): GramCoefficients {
  const { gram, basisLabels, degree, alphaPower, oneMinusAlphaPower } = input;
  if (gram.length !== basisLabels.length || gram.some((row) => row.length !== basisLabels.length)) {
    throw new RangeError("Gram matrix must be square with one row per basis label.");
  }
  const targetDegree = degree.map((value, axis) => 2 * value + alphaPower[axis] + oneMinusAlphaPower[axis]);
  const labels = tensorLabels(targetDegree);
  const index = new Map(labels.map((label, position) => [label.join(","), position]));
  const coefficients = new Array<number>(labels.length).fill(0);
  basisLabels.forEach((left, row) => {
    basisLabels.forEach((right, column) => {
      const target = left.map((value, axis) => value + right[axis] + alphaPower[axis]);
      const weight = target.reduce((product, value, axis) => product
        * binomial(degree[axis], left[axis]) * binomial(degree[axis], right[axis])
        / binomial(targetDegree[axis], value), 1);
      const position = index.get(target.join(","));
      if (position === undefined) throw new RangeError("Pair lies outside the target degree.");
      coefficients[position] += weight * gram[row][column];
    });
  });
  return { targetDegree, labels, coefficients };
}

/** Sum of scaled rank-one terms v v', used to display a Gram matrix with its SOS factors. */
export function rankOneSum(terms: readonly { scale: number; vector: readonly number[] }[]): number[][] {
  const size = terms[0].vector.length;
  return Array.from({ length: size }, (_, row) => Array.from({ length: size }, (__, column) =>
    terms.reduce((sum, term) => sum + term.scale * term.vector[row] * term.vector[column], 0)));
}

export interface PairFootprint {
  targetDegree: number[];
  labels: number[][];
  counts: number[];
}

/**
 * Number of unordered Gram label pairs of one weighted term that land on each target label
 * k = eta + zeta + alphaPower. A block with t labels has t (t + 1) / 2 unordered pairs.
 */
export function pairFootprint(input: {
  degree: readonly number[];
  alphaPower: readonly number[];
  oneMinusAlphaPower: readonly number[];
}): PairFootprint {
  const { degree, alphaPower, oneMinusAlphaPower } = input;
  const targetDegree = degree.map((value, axis) => 2 * value + alphaPower[axis] + oneMinusAlphaPower[axis]);
  const labels = tensorLabels(targetDegree);
  const index = new Map(labels.map((label, position) => [label.join(","), position]));
  const counts = new Array<number>(labels.length).fill(0);
  const basis = tensorLabels([...degree]);
  basis.forEach((left, row) => {
    basis.slice(row).forEach((right) => {
      const target = left.map((value, axis) => value + right[axis] + alphaPower[axis]);
      counts[index.get(target.join(",")) as number] += 1;
    });
  });
  return { targetDegree, labels, counts };
}