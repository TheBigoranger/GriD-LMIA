import { dropNoise, evaluateBernstein, plotScale, sampleBernstein } from "./bernstein.ts";
import type { PlotPoint, PlotRange } from "./bernstein.ts";

export interface SliderLimits extends PlotRange {
  step: number;
}

interface VerticalGeometry {
  height: number;
  margin: { top: number; bottom: number };
}

/** Print a number with at most `digits` significant digits and no padding zeros. */
export function formatNumber(value: number, digits = 6): string {
  const rounded = Number(value.toPrecision(digits));
  const size = Math.abs(rounded);
  if (size !== 0 && (size < 1e-4 || size >= 10 ** digits)) {
    return rounded.toExponential().replace("e+", "e");
  }
  return String(rounded);
}

/** Print a coefficient row. Entries below 1e-12 of the largest one are rounding noise and print as 0. */
export function formatList(values: readonly number[], digits = 6): string {
  const scale = Math.max(...values.map(Math.abs));
  return values
    .map((value) => formatNumber(dropNoise(value, scale), digits))
    .join(", ");
}

/** Choose three to six multiples of 1, 2, 2.5, or 5 times a power of ten. */
export function niceTicks(min: number, max: number): number[] {
  const power = Math.floor(Math.log10(max - min)) - 1;
  for (const exponent of [power, power + 1, power + 2]) {
    for (const base of [1, 2, 2.5, 5]) {
      const step = base * 10 ** exponent;
      const first = Math.ceil(min / step);
      const last = Math.floor(max / step);
      if (last - first >= 2 && last - first <= 5) {
        return Array.from({ length: last - first + 1 }, (_, index) => roundTo(first + index, step));
      }
    }
  }
  // The span is too small for a representable step.
  return [min, max];
}

/** Print ticks with enough digits to tell neighbours apart. */
export function formatTicks(ticks: readonly number[]): string[] {
  const largest = Math.max(...ticks.map(Math.abs));
  const step = ticks[1] - ticks[0];
  const digits = Math.min(15, Math.max(4, Math.ceil(Math.log10(largest / step)) + 2));
  return ticks.map((tick) => formatNumber(tick, Number.isFinite(digits) ? digits : 4));
}

/** Keep the previous range while all values fit and still use at least 35 percent of it. */
export function stableRange(previous: PlotRange | null, values: readonly number[]): PlotRange {
  const fresh = plotScale(values);
  if (previous
      && values.every((value) => value >= previous.min && value <= previous.max)
      && fresh.max - fresh.min >= 0.35 * (previous.max - previous.min)) {
    return previous;
  }
  return fresh;
}

/** Add half a range of room on the side where a drag ended within 5 percent of the edge. */
export function extendAtEdge(range: PlotRange, value: number): PlotRange {
  const span = range.max - range.min;
  if (value - range.min <= 0.05 * span) return { min: range.min - 0.5 * span, max: range.max };
  if (range.max - value <= 0.05 * span) return { min: range.min, max: range.max + 0.5 * span };
  return range;
}

/** Place coefficient i of a degree-m row at i/m. A constant has one point, drawn at the middle. */
export function controlPoints(coefficients: readonly number[]): PlotPoint[] {
  const degree = coefficients.length - 1;
  return coefficients.map((y, index) => ({ x: degree === 0 ? 0.5 : index / degree, y }));
}

/** Return the corners of the convex hull of points sorted by increasing x. */
export function convexHull(points: readonly PlotPoint[]): PlotPoint[] {
  const chain = (ordered: readonly PlotPoint[]) => {
    const corners: PlotPoint[] = [];
    for (const point of ordered) {
      while (corners.length > 1) {
        const a = corners[corners.length - 2];
        const b = corners[corners.length - 1];
        if ((b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x) > 0) break;
        corners.pop();
      }
      corners.push(point);
    }
    return corners;
  };
  if (points.length < 3) return [...points];
  return [...chain(points).slice(0, -1), ...chain([...points].reverse()).slice(0, -1)];
}

/** Choose a power of ten that divides the range into 40 to 400 steps. */
export function sliderStep(range: PlotRange): number {
  return 10 ** Math.floor(Math.log10((range.max - range.min) / 40));
}

/** Round to a multiple of the step without binary tails such as 0.30000000000000004. */
export function roundToStep(value: number, step: number): number {
  return roundTo(Math.round(value / step), step);
}

/** True for shortcuts such as Alt+Left, which belong to the browser and not to a figure. */
export function hasModifier(event: { altKey: boolean; ctrlKey: boolean; metaKey: boolean }): boolean {
  return event.altKey || event.ctrlKey || event.metaKey;
}

/** Next value for a slider key, or null when the key belongs to the page. Arrows may leave the limits. */
export function sliderKeyValue(key: string, value: number, limits: SliderLimits): number | null {
  const { min, max, step } = limits;
  const jump = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[key];
  if (jump !== undefined) return Number((value + jump * step).toPrecision(12));
  if (key === "Home") return roundTo(Math.ceil(min / step), step);
  if (key === "End") return roundTo(Math.floor(max / step), step);
  return null;
}

/** Map a viewport y coordinate to a plotted value, clamped to the visible range. */
export function clientYToValue(
  clientY: number,
  bounds: { top: number; height: number },
  { height, margin }: VerticalGeometry,
  range: PlotRange,
): number {
  const y = (clientY - bounds.top) * height / bounds.height;
  const fraction = (y - margin.top) / (height - margin.top - margin.bottom);
  return range.max - Math.max(0, Math.min(1, fraction)) * (range.max - range.min);
}

/** Move label heights apart by at least `gap`, inside [min, max] when there is room. */
export function spreadLabels(heights: readonly number[], gap: number, min: number, max: number): number[] {
  const order = heights.map((_, index) => index).sort((a, b) => heights[a] - heights[b]);
  const placed = [...heights];
  let floor = min;
  for (const index of order) {
    placed[index] = Math.max(placed[index], floor);
    floor = placed[index] + gap;
  }
  let ceiling = max;
  for (const index of order.reverse()) {
    placed[index] = Math.min(placed[index], ceiling);
    ceiling = placed[index] - gap;
  }
  return placed;
}

/** Locate the minimum of a Bernstein row on [0, 1] by sampling and a local ternary search. */
export function minimumOnUnit(coefficients: readonly number[]): PlotPoint {
  const count = 201;
  const samples = sampleBernstein(coefficients, count);
  const best = samples.reduce((least, point) => (point.y < least.y ? point : least));
  let low = Math.max(0, best.x - 1 / (count - 1));
  let high = Math.min(1, best.x + 1 / (count - 1));
  for (let step = 0; step < 60; step += 1) {
    const left = low + (high - low) / 3;
    const right = high - (high - low) / 3;
    if (evaluateBernstein(coefficients, left) <= evaluateBernstein(coefficients, right)) high = right;
    else low = left;
  }
  const x = (low + high) / 2;
  const y = evaluateBernstein(coefficients, x);
  return y < best.y ? { x, y } : best;
}

function roundTo(multiple: number, step: number): number {
  // Adding 0 turns -0 into 0.
  return Number((multiple * step).toPrecision(12)) + 0;
}
