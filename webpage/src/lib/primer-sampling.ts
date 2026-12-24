import { evaluateBernstein } from "./bernstein.ts";
import type { PlotPoint } from "./bernstein.ts";

export interface SampledBound {
  /** Smallest P allowed at each evenly spaced sample. */
  nodes: number[];
  /** Average of the piecewise linear P on [0, 1]. */
  average: number;
  /** Points of S = 2aP - q, including every sample and every interval midpoint. */
  target: PlotPoint[];
  worst: PlotPoint;
  /** Number of intervals between samples where S goes below zero. */
  violated: number;
}

const pointsPerCell = 16;

const decay = (rho: number) => 1 + rho;

/** The smallest P that satisfies 2aP - q >= 0 at one rho, for a = 1 + rho and q = 1 + 4 rho (1 - rho). */
export function lowerLimit(rho: number): number {
  return (1 + 4 * rho * (1 - rho)) / (2 * decay(rho));
}

/** Impose S >= 0 at `count` evenly spaced samples only, and report what happens between them. */
export function sampledBound(count: number): SampledBound {
  if (!Number.isInteger(count) || count < 2) {
    throw new RangeError("Use at least two sample points.");
  }
  const cells = count - 1;
  const rhos = Array.from({ length: count }, (_, index) => index / cells);
  const nodes = rhos.map(lowerLimit);
  // S vanishes at both ends of a cell, so its only free Bernstein coefficient is the middle one.
  const middles = rhos.slice(1).map((right, index) => {
    const left = rhos[index];
    const q = 1 + 2 * (left + right) - 4 * left * right;
    return decay(left) * nodes[index + 1] + decay(right) * nodes[index] - q;
  });
  const target = middles.flatMap((middle, index) => Array.from({ length: pointsPerCell }, (_, step) => {
    const alpha = step / pointsPerCell;
    return { x: (index + alpha) / cells, y: evaluateBernstein([0, middle, 0], alpha) };
  }));
  target.push({ x: 1, y: 0 });
  const lowest = Math.min(...middles);
  return {
    nodes,
    average: (nodes.reduce((sum, value) => sum + value, 0) - (nodes[0] + nodes[cells]) / 2) / cells,
    target,
    worst: { x: (middles.indexOf(lowest) + 0.5) / cells, y: lowest / 2 },
    violated: middles.filter((middle) => middle < 0).length,
  };
}
