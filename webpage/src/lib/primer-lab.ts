import { minimumOnUnit } from "./bernstein-plot.ts";
import type { PlotPoint } from "./bernstein.ts";
import { COEFFICIENT_TOLERANCE } from "./polya-ladder.ts";

/**
 * "violated" means that the curve itself goes below zero. "inconclusive" means that some coefficient
 * is negative while the curve stays at or above zero.
 */
export type LabVerdict = "proved" | "inconclusive" | "violated";

export interface LabReport {
  minCoefficient: number;
  /** Lowest point of the curve, with x measured on the whole cell. */
  minimum: PlotPoint;
  /** Lowest negative end coefficient. It is a value of the curve, so the coefficients alone show a violation. */
  negativeEnd: PlotPoint | null;
  verdict: LabVerdict;
}

/** Cut a Bernstein row at the middle of its interval by repeated averages of neighbors. */
export function splitBernstein(coefficients: readonly number[]): [number[], number[]] {
  let row = [...coefficients];
  const left = [row[0]];
  const right = [row[row.length - 1]];
  while (row.length > 1) {
    row = row.slice(1).map((value, index) => (row[index] + value) / 2);
    left.push(row[0]);
    right.unshift(row[row.length - 1]);
  }
  return [left, right];
}

/** Apply the coefficient test to equal pieces of one cell and compare it with the curve. */
export function judgePieces(pieces: readonly (readonly number[])[]): LabReport {
  const lowest = (points: PlotPoint[]) => points.reduce((least, point) => (point.y < least.y ? point : least));
  const minimum = lowest(pieces.map((row, piece) => {
    const { x, y } = minimumOnUnit(row);
    return { x: (piece + x) / pieces.length, y };
  }));
  const end = lowest(pieces.flatMap((row, piece) => [
    { x: piece / pieces.length, y: row[0] },
    { x: (piece + 1) / pieces.length, y: row[row.length - 1] },
  ]));
  const minCoefficient = Math.min(...pieces.flat());
  let verdict: LabVerdict = "inconclusive";
  if (minCoefficient >= -COEFFICIENT_TOLERANCE) verdict = "proved";
  else if (minimum.y < -COEFFICIENT_TOLERANCE) verdict = "violated";
  return { minCoefficient, minimum, negativeEnd: end.y < -COEFFICIENT_TOLERANCE ? end : null, verdict };
}

/** Change one coefficient. Neighboring pieces share the value at the point where they meet. */
export function setCoefficient(
  pieces: readonly (readonly number[])[],
  piece: number,
  index: number,
  value: number,
): number[][] {
  const next = pieces.map((row) => [...row]);
  next[piece][index] = value;
  if (index === 0 && piece > 0) next[piece - 1][next[piece - 1].length - 1] = value;
  if (index === next[piece].length - 1 && piece < next.length - 1) next[piece + 1][0] = value;
  return next;
}
