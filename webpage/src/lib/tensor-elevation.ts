import { elevateBernstein } from "./manual-explorers.ts";

export interface ElevationStep {
  axis: number;
  degree: number[];
  values: number[];
}

/** Enumerate tensor labels with the last axis varying fastest, as helper.combRows does. */
export function tensorLabels(degree: readonly number[]): number[][] {
  return degree.reduce<number[][]>(
    (rows, axisDegree) => rows.flatMap((row) =>
      Array.from({ length: axisDegree + 1 }, (_, value) => [...row, value])),
    [[]],
  );
}

function flatIndex(label: readonly number[], degree: readonly number[]): number {
  return label.reduce((index, value, axis) => index * (degree[axis] + 1) + value, 0);
}

/** Raise one axis by one degree, leaving every other label coordinate unchanged. */
export function elevateAlongAxis(
  values: readonly number[],
  degree: readonly number[],
  axis: number,
): number[] {
  const nextDegree = degree.map((value, index) => (index === axis ? value + 1 : value));
  const next = new Array<number>(nextDegree.reduce((product, value) => product * (value + 1), 1)).fill(0);
  for (const label of tensorLabels(degree.map((value, index) => (index === axis ? 0 : value)))) {
    const line = Array.from({ length: degree[axis] + 1 }, (_, value) => {
      const source = [...label];
      source[axis] = value;
      return values[flatIndex(source, degree)];
    });
    elevateBernstein(line, 1).forEach((value, position) => {
      const target = [...label];
      target[axis] = position;
      next[flatIndex(target, nextDegree)] = value;
    });
  }
  return next;
}

/** Elevate axis by axis, recording every intermediate coefficient array. */
export function elevateAxisSteps(
  coefficients: readonly number[],
  sourceDegree: readonly number[],
  targetDegree: readonly number[],
): ElevationStep[] {
  if (sourceDegree.length !== targetDegree.length
    || targetDegree.some((value, axis) => !Number.isInteger(value) || value < sourceDegree[axis])) {
    throw new RangeError("Every target degree must be an integer at least the source degree.");
  }
  const expected = sourceDegree.reduce((product, value) => product * (value + 1), 1);
  if (coefficients.length !== expected || coefficients.some((value) => !Number.isFinite(value))) {
    throw new RangeError(`Coefficients must contain ${expected} finite values.`);
  }
  let values = [...coefficients];
  const degree = [...sourceDegree];
  const steps: ElevationStep[] = [];
  for (let axis = 0; axis < degree.length; axis += 1) {
    while (degree[axis] < targetDegree[axis]) {
      values = elevateAlongAxis(values, degree, axis);
      degree[axis] += 1;
      steps.push({ axis, degree: [...degree], values: [...values] });
    }
  }
  return steps;
}
