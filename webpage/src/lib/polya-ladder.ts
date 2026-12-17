import { buildElevationPlan } from "./assembly-plans.ts";
import { elevateBernstein } from "./manual-explorers.ts";

/** Absolute tolerance that pdlmi applies to known-data coefficient tests. */
export const COEFFICIENT_TOLERANCE = 1e-10;

export interface PolyaLevel {
  increment: number;
  degree: number;
  coefficients: number[];
  minimum: number;
  passes: boolean;
}

export interface PolyaTensorLevel {
  increment: number[];
  degree: number[];
  constraintsPerCell: number;
  minimum: number;
  passes: boolean;
}

/** Elevate one-parameter coefficients by each requested increment and test the Direct condition. */
export function polyaLevels(
  coefficients: readonly number[],
  increments: readonly number[],
  tolerance = COEFFICIENT_TOLERANCE,
): PolyaLevel[] {
  return increments.map((increment) => {
    const elevated = elevateBernstein(coefficients, increment);
    const minimum = Math.min(...elevated);
    return {
      increment,
      degree: elevated.length - 1,
      coefficients: elevated,
      minimum,
      passes: minimum >= -tolerance,
    };
  });
}

/**
 * Smallest coefficient of alpha^2 - alpha + c after elevation to the given degree.
 * The minimum occurs at the middle label, so it depends on the largest odd degree not above n.
 */
export function quadraticElevatedMinimum(c: number, degree: number): number {
  if (!Number.isInteger(degree) || degree < 2) {
    throw new RangeError("Degree must be an integer of at least two.");
  }
  const oddDegree = degree % 2 === 1 ? degree : degree - 1;
  return c - 0.25 - 1 / (4 * oddDegree);
}

/** Direction-wise increments for a tensor coefficient array in last-axis-fastest order. */
export function polyaTensorLevels(
  coefficients: readonly number[],
  sourceDegree: readonly number[],
  increments: readonly (readonly number[])[],
  tolerance = COEFFICIENT_TOLERANCE,
): PolyaTensorLevel[] {
  return increments.map((increment) => {
    if (increment.length !== sourceDegree.length) {
      throw new RangeError("Increment and source degree must use the same number of axes.");
    }
    const targetDegree = sourceDegree.map((value, axis) => value + increment[axis]);
    const plan = buildElevationPlan({ sourceDegree, targetDegree, coefficients });
    const minimum = Math.min(...plan.transformed);
    return {
      increment: [...increment],
      degree: targetDegree,
      constraintsPerCell: plan.transformed.length,
      minimum,
      passes: minimum >= -tolerance,
    };
  });
}
