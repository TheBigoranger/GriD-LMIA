import { dropNoise } from "./bernstein.ts";

export interface JoinedCells {
  /** Five coefficients from left to right. Entry 2 belongs to both cells. */
  values: number[];
  /** Horizontal place of each coefficient on [0, 1]. */
  positions: number[];
  /** Degree-two Bernstein rows of the two cells. */
  cells: [number[], number[]];
  /** Slope of each piece at the knot. */
  slopes: [number, number];
  /** How many of the five coefficients can be chosen freely. */
  free: number;
}

/** Join two quadratic pieces at a knot, with equal values and, if `smooth`, equal slopes. */
export function joinCells(row: readonly number[], knot: number, smooth: boolean): JoinedCells {
  if (row.length !== 5) throw new RangeError("Two quadratic cells need five coefficients.");
  if (!(knot > 0 && knot < 1)) throw new RangeError("The knot must lie strictly between 0 and 1.");
  const values = [...row];
  // Equal slopes 2(y2 - y1)/t = 2(y3 - y2)/(1 - t) leave one choice for y2.
  if (smooth) values[2] = (1 - knot) * values[1] + knot * values[3];
  const size = Math.max(...values.map(Math.abs));
  return {
    values,
    positions: [0, knot / 2, knot, (1 + knot) / 2, 1],
    cells: [values.slice(0, 3), values.slice(2)],
    slopes: [
      dropNoise(2 * (values[2] - values[1]) / knot, size / knot),
      dropNoise(2 * (values[3] - values[2]) / (1 - knot), size / (1 - knot)),
    ],
    free: smooth ? 4 : 5,
  };
}
