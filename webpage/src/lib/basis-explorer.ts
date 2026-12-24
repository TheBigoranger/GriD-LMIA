import { bernsteinBasisWeights, sampleBernstein } from "./bernstein.ts";
import type { PlotPoint } from "./bernstein.ts";

export interface WeightedAverage {
  rows: { label: number; weight: number; coefficient: number; product: number }[];
  weightSum: number;
  value: number;
}

/** Points of every basis function of one degree. Basis function i has coefficient 1 at i and 0 elsewhere. */
export function basisCurves(degree: number): PlotPoint[][] {
  return Array.from({ length: degree + 1 }, (_, label) =>
    sampleBernstein(Array.from({ length: degree + 1 }, (__, index) => Number(index === label))));
}

/** Split the value at alpha into one weight-times-coefficient term per label. */
export function weightedAverage(coefficients: readonly number[], alpha: number): WeightedAverage {
  const rows = bernsteinBasisWeights(coefficients.length - 1, alpha).map((weight, label) => ({
    label, weight, coefficient: coefficients[label], product: weight * coefficients[label],
  }));
  return {
    rows,
    weightSum: rows.reduce((sum, row) => sum + row.weight, 0),
    value: rows.reduce((sum, row) => sum + row.product, 0),
  };
}
