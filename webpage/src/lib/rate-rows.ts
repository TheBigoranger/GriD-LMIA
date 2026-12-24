import { buildElevationPlan } from "./assembly-plans.ts";
import { formatNumber } from "./bernstein-plot.ts";
import { combinationRows } from "./manual-explorers.ts";
import { tensorLabels } from "./tensor-elevation.ts";

export type RateBounds = readonly (readonly [number, number])[];

export interface PartialRow {
  axis: number;
  degree: number[];
  values: number[];
}

export interface RateRowTable {
  degree: number[];
  labels: number[][];
  vertices: number[][];
  partials: PartialRow[];
  elevated: number[][];
  rows: number[][];
}

/** Distinct rate vertices in helper.rateVerts order: a fixed axis contributes one value. */
export function rateVertices(bounds: RateBounds): number[][] {
  return combinationRows(bounds.map(([lower, upper]) => (lower === upper ? [lower] : [lower, upper])));
}

/**
 * Map one rate axis to [0, 1]. The axis starts or ends at zero unless the bounds would then fill less
 * than 25 percent of it. `zero` is the position of zero, or null when zero is off the axis.
 */
export function rateScale(lower: number, upper: number): { position: (rate: number) => number; zero: number | null } {
  // Dividing by the largest bound first keeps the span of huge bounds finite.
  const unit = Math.max(Math.abs(lower), Math.abs(upper)) || 1;
  let min = Math.min(lower / unit, 0);
  let max = Math.max(upper / unit, 0);
  const width = upper / unit - lower / unit;
  if (min === max) [min, max] = [-1, 1];
  else if (width > 0 && width < 0.25 * (max - min)) [min, max] = [lower / unit, upper / unit];
  const position = (rate: number) => (rate / unit - min) / (max - min);
  return { position, zero: min <= 0 && max >= 0 ? position(0) : null };
}

/** Room left of the rate box for the tick labels of the vertical axis, at most 8 px per 13 px character. */
export function rateLabelMargin(labels: readonly string[]): number {
  return Math.max(72, 36 + 8 * Math.max(0, ...labels.map((label) => label.length)));
}

/** Index pairs of vertices that differ in exactly one rate. */
export function boxEdges(vertices: readonly (readonly number[])[]): [number, number][] {
  return vertices.flatMap((from, start) => vertices.slice(start + 1).flatMap((to, offset) => (
    from.filter((rate, axis) => rate !== to[axis]).length === 1
      ? [[start, start + 1 + offset] as [number, number]]
      : [])));
}

/** Text of the combination of partial derivatives stored in the row of one vertex. */
export function rateRowFormula(vertex: readonly number[]): string {
  return vertex.map((rate, axis) => {
    const sign = rate < 0 ? "−" : "+";
    const lead = axis === 0 ? sign.replace("+", "") : ` ${sign} `;
    return `${lead}${formatNumber(Math.abs(rate))} ∂P/∂ρ${"₁₂₃"[axis]}`;
  }).join("");
}

function flatIndex(label: readonly number[], degree: readonly number[]): number {
  return label.reduce((index, value, axis) => index * (degree[axis] + 1) + value, 0);
}

/**
 * Cell-wise partials m_s/h_s (C[i+e_s] - C[i]), each elevated to the source degree m
 * when there are several parameters. One parameter keeps the reduced degree m-1.
 */
export function rateRowTable(input: {
  coefficients: readonly number[];
  degree: readonly number[];
  widths: readonly number[];
  bounds: RateBounds;
}): RateRowTable {
  const { coefficients, degree, widths, bounds } = input;
  const axes = degree.length;
  if (widths.length !== axes || bounds.length !== axes) {
    throw new RangeError("Degree, widths, and rate bounds need one entry per axis.");
  }
  if (widths.some((width) => !(width > 0)) || bounds.some(([lower, upper]) => !(lower <= upper))) {
    throw new RangeError("Cell widths must be positive and every rate lower bound must not exceed its upper bound.");
  }
  const labels = tensorLabels(degree);
  if (coefficients.length !== labels.length) {
    throw new RangeError(`Coefficients must contain ${labels.length} values.`);
  }
  const commonDegree = axes === 1 ? [Math.max(degree[0] - 1, 0)] : [...degree];

  const partials: PartialRow[] = [];
  const elevated: number[][] = [];
  for (let axis = 0; axis < axes; axis += 1) {
    if (degree[axis] === 0) {
      partials.push({ axis, degree: [...degree], values: new Array(labels.length).fill(0) });
      elevated.push(new Array(tensorLabels(commonDegree).length).fill(0));
      continue;
    }
    const lower = degree.map((value, index) => (index === axis ? value - 1 : value));
    const values = tensorLabels(lower).map((label) => {
      const up = label.map((value, index) => (index === axis ? value + 1 : value));
      return degree[axis] / widths[axis]
        * (coefficients[flatIndex(up, degree)] - coefficients[flatIndex(label, degree)]);
    });
    partials.push({ axis, degree: lower, values });
    elevated.push(axes === 1
      ? values
      : buildElevationPlan({ sourceDegree: lower, targetDegree: commonDegree, coefficients: values }).transformed);
  }

  const vertices = rateVertices(bounds);
  const rows = vertices.map((vertex) => elevated[0].map((_, column) =>
    vertex.length === 0 ? 0 : elevated.reduce((sum, partial, axis) => sum + vertex[axis] * partial[column], 0)));
  return { degree: commonDegree, labels: tensorLabels(commonDegree), vertices, partials, elevated, rows };
}

/** Multilinear weights that write a rate in the box as a convex combination of its vertices. */
export function vertexWeights(bounds: RateBounds, rate: readonly number[]): number[] {
  if (rate.length !== bounds.length) throw new RangeError("Rate needs one entry per axis.");
  const factors = bounds.map(([lower, upper], axis) => {
    if (rate[axis] < lower || rate[axis] > upper) throw new RangeError("Rate lies outside the rate box.");
    if (lower === upper) return [1];
    const t = (rate[axis] - lower) / (upper - lower);
    return [1 - t, t];
  });
  return combinationRows(factors).map((choice) => choice.reduce((product, value) => product * value, 1));
}
