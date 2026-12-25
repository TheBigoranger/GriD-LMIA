import { dropNoise, plainNumberText } from "./bernstein.ts";

/** One message per form field, so that a form can mark the input that needs a change. */
export type FieldErrors<Field extends string> = Partial<Record<Field, string>>;

export interface ElevationEntry {
  target: number[];
  source: number[];
  weight: number;
}

export interface ElevationPlan {
  sourceDegree: number[];
  targetDegree: number[];
  sourceCoefficients: number[];
  packedShape: number[];
  targetShape: number[];
  entries: ElevationEntry[];
  nnz: number;
  transformed: number[];
  maximumSampleError: number;
}

export type ProductRoute = "numeric" | "known-affine" | "affine-known";

export interface ProductContribution {
  target: number[];
  left: number[];
  right: number[];
  weight: number;
}

export interface ProductPlan {
  route: ProductRoute;
  kernel: "weighted block contraction";
  outputDegree: number[];
  labelCounts: [number, number, number];
  contributions: ProductContribution[];
  outputCoefficients: number[] | null;
  contractionBlocks: string[];
}

export type GramFamily = "putinar" | "sparseputinar" | "sparsefullbox" | "fullbox";

export interface GramMapEntry {
  target: number[];
  kind: "diagonal" | "paired off-diagonal";
  pair: [number[], number[]];
  weight: number;
}

export interface GramBlockPlan {
  /** Gram matrix of the term, such as "Q₀" or "Q₁₂". The digits list the axes of the generator. */
  name: string;
  /** Weight that multiplies the term, such as "1" or "α₁(1−α₁)". */
  generator: string;
  generatorPowers: { alpha: number[]; oneMinusAlpha: number[] };
  /** Bernstein degree of the complete Gram basis of the term. */
  degree: number[];
  windowStart: number[];
  windowShape: number[];
  /** Block size for a scalar target. An n x n target multiplies it by n. */
  psdDimension: number;
  map: GramMapEntry[];
}

export interface GramAssembly {
  family: GramFamily;
  /** State that pdlmi stores after the window endpoints are applied. */
  effectiveFamily: GramFamily | "direct";
  residualDegree: number[];
  order: number[];
  targetDegree: number[];
  targetLabels: number[][];
  /** Empty when the request returns the Direct coefficient test. */
  blocks: GramBlockPlan[];
}

export interface GramTerm {
  name: string;
  generator: string;
  degree: number[];
  /** Basis labels of the rows and columns. */
  labels: number[][];
  /** Entry (a, b): its target label, the weight of the ordered pair, and the number of windows that hold it. */
  entries: { target: number[]; weight: number; windows: number }[][];
  windowShape: number[];
  windowCount: number;
}

/** Run one field reader and store its message under the field name. */
function readField<T, Field extends string>(errors: FieldErrors<Field>, field: Field, read: () => T): T | undefined {
  try {
    return read();
  } catch (reason) {
    errors[field] = reason instanceof Error ? reason.message : "Check this field.";
    return undefined;
  }
}

function listed(text: string): number[] {
  return plainNumberText(text).split(/[\s,]+/).filter(Boolean).map(Number);
}

/** Read one whole number for every axis, or a single number that applies to all axes. */
function readAxisNumbers(text: string, axes: number, max: number, name: string): number[] {
  const values = listed(text);
  if ((values.length !== 1 && values.length !== axes)
    || values.some((value) => !Number.isInteger(value) || value < 0 || value > max)) {
    throw new RangeError(axes === 1
      ? `${name} must be a whole number from 0 to ${max}.`
      : `${name} must be one or ${axes} whole numbers from 0 to ${max}.`);
  }
  return values.length === axes ? values : Array(axes).fill(values[0]);
}

function readCoefficients(text: string, count: number): number[] {
  const wrong = plainNumberText(text).split(/[\s,]+/).find((entry) => !Number.isFinite(Number(entry)));
  if (wrong) throw new RangeError(`"${wrong}" is not a finite decimal number. Write a value such as 0.25.`);
  const values = listed(text);
  if (values.length !== count) {
    throw new RangeError(`Enter ${count} finite number${count === 1 ? "" : "s"} for this degree. There ${values.length === 1 ? "is" : "are"} ${values.length} now.`);
  }
  return values;
}

function labelCount(degree: readonly number[]): number {
  return degree.reduce((product, value) => product * (value + 1), 1);
}

function binomial(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  const r = Math.min(k, n - k);
  let value = 1;
  for (let index = 1; index <= r; index += 1) {
    value *= (n - r + index) / index;
  }
  return value;
}

function validateDegree(value: readonly number[], name: string): number[] {
  if (value.length < 1 || value.length > 3
    || value.some((entry) => !Number.isInteger(entry) || entry < 0 || entry > 8)) {
    throw new RangeError(`${name} must contain one to three integers from 0 to 8.`);
  }
  return [...value];
}

function tensorRows(degree: readonly number[]): number[][] {
  return degree.reduce<number[][]>(
    (rows, axisDegree) => rows.flatMap((row) =>
      Array.from({ length: axisDegree + 1 }, (_, value) => [...row, value])),
    [[]],
  );
}

function tensorBernsteinValue(coefficients: readonly number[], degree: readonly number[], point: readonly number[]): number {
  return tensorRows(degree).reduce((sum, label, index) => {
    const basis = label.reduce((product, value, axis) => product
      * binomial(degree[axis], value)
      * point[axis] ** value
      * (1 - point[axis]) ** (degree[axis] - value), 1);
    return sum + coefficients[index] * basis;
  }, 0);
}

/** Build the numeric sparse map used to elevate packed tensor coefficients. */
export function buildElevationPlan(input: {
  sourceDegree: readonly number[];
  targetDegree: readonly number[];
  coefficients: readonly number[];
}): ElevationPlan {
  const sourceDegree = validateDegree(input.sourceDegree, "Source degree");
  const targetDegree = validateDegree(input.targetDegree, "Target degree");
  if (sourceDegree.length !== targetDegree.length) {
    throw new RangeError("Source and target degrees must use the same number of axes.");
  }
  if (targetDegree.some((value, axis) => value < sourceDegree[axis])) {
    throw new RangeError("Every target degree must be at least the source degree.");
  }
  const sourceLabels = tensorRows(sourceDegree);
  const targetLabels = tensorRows(targetDegree);
  if (input.coefficients.length !== sourceLabels.length
    || input.coefficients.some((value) => !Number.isFinite(value))) {
    throw new RangeError(`Coefficients must contain ${sourceLabels.length} finite values.`);
  }

  const entries: ElevationEntry[] = [];
  const transformed = targetLabels.map((target) => {
    let size = 0;
    const total = sourceLabels.reduce((sum, source, sourceIndex) => {
      let weight = 1;
      for (let axis = 0; axis < sourceDegree.length; axis += 1) {
        const increment = targetDegree[axis] - sourceDegree[axis];
        const factor = binomial(sourceDegree[axis], source[axis])
          * binomial(increment, target[axis] - source[axis])
          / binomial(targetDegree[axis], target[axis]);
        weight *= factor;
      }
      if (weight !== 0) entries.push({ target: [...target], source: [...source], weight });
      const term = input.coefficients[sourceIndex] * weight;
      size = Math.max(size, Math.abs(term));
      return sum + term;
    }, 0);
    return dropNoise(total, size);
  });

  if (transformed.some((value) => !Number.isFinite(value))) throw new RangeError("These coefficients are too large to elevate.");

  const sampleAxes = sourceDegree.map(() => [0, 0.25, 0.5, 0.75, 1]);
  const samplePoints = sampleAxes.reduce<number[][]>(
    (rows, axis) => rows.flatMap((row) => axis.map((value) => [...row, value])),
    [[]],
  );
  const maximumSampleError = Math.max(...samplePoints.map((point) => Math.abs(
    tensorBernsteinValue(input.coefficients, sourceDegree, point)
      - tensorBernsteinValue(transformed, targetDegree, point),
  )));

  return {
    sourceDegree,
    targetDegree,
    sourceCoefficients: [...input.coefficients],
    packedShape: sourceDegree.map((value) => value + 1),
    targetShape: targetDegree.map((value) => value + 1),
    entries,
    nnz: entries.length,
    transformed,
    maximumSampleError,
  };
}

/** Read the elevation form. The number of source degrees sets the number of parameters. */
export function readElevationDraft(draft: { source: string; target: string; coefficients: string }): {
  plan: ElevationPlan | null;
  errors: FieldErrors<"source" | "target" | "coefficients">;
} {
  const errors: FieldErrors<"source" | "target" | "coefficients"> = {};
  const axes = Math.min(2, Math.max(1, listed(draft.source).length));
  const sourceDegree = readField(errors, "source", () => readAxisNumbers(draft.source, axes, 4, "Degree"));
  const targetDegree = readField(errors, "target", () => {
    const values = readAxisNumbers(draft.target, axes, 4, "Degree");
    if (sourceDegree && values.some((value, axis) => value < sourceDegree[axis])) {
      throw new RangeError(`The new degree must be at least ${sourceDegree.join(", ")}.`);
    }
    return values;
  });
  const coefficients = sourceDegree
    && readField(errors, "coefficients", () => readCoefficients(draft.coefficients, labelCount(sourceDegree)));
  const plan = sourceDegree && targetDegree && coefficients
    ? readField(errors, "coefficients", () => buildElevationPlan({ sourceDegree, targetDegree, coefficients }))
    : undefined;
  return { plan: plan ?? null, errors };
}

/** Build the normalized coefficient-pair plan used by each product payload route. */
export function buildProductPlan(input: {
  leftDegree: readonly number[];
  rightDegree: readonly number[];
  route: ProductRoute;
  leftCoefficients?: readonly number[];
  rightCoefficients?: readonly number[];
}): ProductPlan {
  const leftDegree = validateDegree(input.leftDegree, "Left degree");
  const rightDegree = validateDegree(input.rightDegree, "Right degree");
  if (leftDegree.length !== rightDegree.length) {
    throw new RangeError("Left and right degrees must use the same number of axes.");
  }
  const outputDegree = leftDegree.map((value, axis) => value + rightDegree[axis]);
  const leftLabels = tensorRows(leftDegree);
  const rightLabels = tensorRows(rightDegree);
  const outputLabels = tensorRows(outputDegree);
  const contributions: ProductContribution[] = [];

  for (const target of outputLabels) {
    for (const left of leftLabels) {
      for (const right of rightLabels) {
        if (!target.every((value, axis) => value === left[axis] + right[axis])) continue;
        const weight = target.reduce((product, value, axis) => product
          * binomial(leftDegree[axis], left[axis])
          * binomial(rightDegree[axis], right[axis])
          / binomial(outputDegree[axis], value), 1);
        contributions.push({ target: [...target], left: [...left], right: [...right], weight });
      }
    }
  }

  let outputCoefficients: number[] | null = null;
  if (input.route === "numeric") {
    if (input.leftCoefficients?.length !== leftLabels.length
      || input.rightCoefficients?.length !== rightLabels.length
      || [...input.leftCoefficients, ...input.rightCoefficients].some((value) => !Number.isFinite(value))) {
      throw new RangeError(`Numeric coefficients must have shapes ${leftLabels.length} and ${rightLabels.length}.`);
    }
    outputCoefficients = outputLabels.map((target) => contributions
      .filter((item) => item.target.every((value, axis) => value === target[axis]))
      .reduce((sum, item) => {
        const leftIndex = leftLabels.findIndex((label) => label.every((value, axis) => value === item.left[axis]));
        const rightIndex = rightLabels.findIndex((label) => label.every((value, axis) => value === item.right[axis]));
        return sum + input.leftCoefficients![leftIndex] * input.rightCoefficients![rightIndex] * item.weight;
      }, 0));
    if (outputCoefficients.some((value) => !Number.isFinite(value))) throw new RangeError("These coefficients are too large to multiply.");
  }

  const contractionBlocks = {
    numeric: ["known-left x known-right"],
    "known-affine": ["known-left x affine-right"],
    "affine-known": ["affine-left x known-right"],
  }[input.route];

  return {
    route: input.route,
    kernel: "weighted block contraction",
    contractionBlocks,
    outputDegree,
    labelCounts: [leftLabels.length, rightLabels.length, outputLabels.length],
    contributions,
    outputCoefficients,
  };
}

type ProductField = "leftDegree" | "rightDegree" | "left" | "right";

/** Read the product form. Coefficients are read for the numeric route only. */
export function readProductDraft(draft: Record<ProductField, string> & { route: ProductRoute }): {
  plan: ProductPlan | null;
  errors: FieldErrors<ProductField>;
} {
  const errors: FieldErrors<ProductField> = {};
  const axes = Math.min(2, Math.max(1, listed(draft.leftDegree).length));
  const leftDegree = readField(errors, "leftDegree", () => readAxisNumbers(draft.leftDegree, axes, 3, "Degree"));
  const rightDegree = readField(errors, "rightDegree", () => readAxisNumbers(draft.rightDegree, axes, 3, "Degree"));
  const numeric = draft.route === "numeric";
  const leftCoefficients = numeric && leftDegree
    ? readField(errors, "left", () => readCoefficients(draft.left, labelCount(leftDegree))) : undefined;
  const rightCoefficients = numeric && rightDegree
    ? readField(errors, "right", () => readCoefficients(draft.right, labelCount(rightDegree))) : undefined;
  if (!leftDegree || !rightDegree || Object.keys(errors).length > 0) return { plan: null, errors };
  const plan = readField(errors, "right", () => buildProductPlan({
    leftDegree, rightDegree, route: draft.route, leftCoefficients, rightCoefficients,
  }));
  return { plan: plan ?? null, errors };
}

interface GramSpec {
  degree: number[];
  alpha: number[];
  oneMinusAlpha: number[];
  name: string;
  label: string;
}

const subscript = (value: number) => String.fromCharCode(0x2080 + value);

/** Mirror putSpec/boxSpec, including the one-dimensional parity split. */
function gramSpecs(family: GramFamily, residualDegree: readonly number[], order: readonly number[]): {
  targetDegree: number[];
  specs: GramSpec[];
} {
  const nPar = order.length;
  if (nPar === 1 && residualDegree[0] % 2 === 1) {
    return {
      targetDegree: [2 * order[0] + 1],
      specs: [
        { degree: [order[0]], alpha: [0], oneMinusAlpha: [1], name: "Q₀", label: "1−α" },
        { degree: [order[0]], alpha: [1], oneMinusAlpha: [0], name: "Q₁", label: "α" },
      ],
    };
  }
  if (nPar === 1) {
    const specs: GramSpec[] = [
      { degree: [order[0]], alpha: [0], oneMinusAlpha: [0], name: "Q₀", label: "1" },
    ];
    if (order[0] > 0) {
      specs.push({
        degree: [order[0] - 1], alpha: [1], oneMinusAlpha: [1],
        name: "Q₁", label: "α(1−α)",
      });
    }
    return { targetDegree: [2 * order[0]], specs };
  }

  // Rows of helper.combRows for the box family, and the empty and singleton masks for Putinar.
  const masks = family === "putinar" || family === "sparseputinar"
    ? [Array(nPar).fill(0), ...Array.from({ length: nPar }, (_, axis) =>
      Array.from({ length: nPar }, (__, index) => Number(index === axis)))]
    : tensorRows(Array(nPar).fill(1));
  return {
    targetDegree: order.map((value) => 2 * value),
    specs: masks.map((mask) => {
      const axes = mask.flatMap((value, axis) => (value ? [subscript(axis + 1)] : []));
      return {
        degree: order.map((value, axis) => value - mask[axis]),
        alpha: mask,
        oneMinusAlpha: [...mask],
        name: `Q${axes.join("") || "₀"}`,
        label: axes.map((axis) => `α${axis}(1−α${axis})`).join(" ") || "1",
      };
    }).filter((spec) => spec.degree.every((value) => value >= 0)),
  };
}

function sameLabel(left: readonly number[], right: readonly number[]): boolean {
  return left.every((value, axis) => value === right[axis]);
}

/** Smallest order that pdlmi accepts for one residual degree. */
export function minimumGramOrder(residualDegree: readonly number[]): number[] {
  return residualDegree.map((value) => (residualDegree.length === 1 ? Math.floor(value / 2) : Math.ceil(value / 2)));
}

/** Build the Bernstein–Gram maps of one certificate for a scalar target on one cell. */
export function buildGramAssembly(input: {
  family: GramFamily;
  residualDegree: readonly number[];
  order: readonly number[];
  /** Side of the sliding windows. The dense families ignore it. */
  windowSize?: number;
}): GramAssembly {
  const { family } = input;
  const residualDegree = validateDegree(input.residualDegree, "Residual degree");
  const order = validateDegree(input.order, "Gram order");
  if (residualDegree.length !== order.length) {
    throw new RangeError("Residual degree and Gram order must use the same number of axes.");
  }
  const minimumOrder = minimumGramOrder(residualDegree);
  if (order.some((value, axis) => value < minimumOrder[axis])) {
    throw new RangeError(`Order must be at least ${minimumOrder.join(", ")} for this degree.`);
  }
  const sparse = family === "sparseputinar" || family === "sparsefullbox";
  const window = input.windowSize ?? Number.NaN;
  if (sparse && (!Number.isInteger(window) || window < 1)) {
    throw new RangeError("Window side must be a whole number of at least 1.");
  }

  // Endpoint rules of pdlmi.m.
  let effectiveFamily: GramAssembly["effectiveFamily"] = family;
  if (sparse && window === 1) {
    if (family === "sparsefullbox" || order.length === 1) effectiveFamily = "direct";
  } else if (sparse && order.every((value) => window >= value + 1)) {
    effectiveFamily = family === "sparseputinar" ? "putinar" : "fullbox";
  }
  if (effectiveFamily === "direct") {
    return {
      family, effectiveFamily, residualDegree, order,
      targetDegree: residualDegree, targetLabels: tensorRows(residualDegree), blocks: [],
    };
  }

  const { targetDegree, specs } = gramSpecs(family, residualDegree, order);
  const blocks: GramBlockPlan[] = [];
  for (const spec of specs) {
    const windowShape = spec.degree.map((value) => sparse ? Math.min(window, value + 1) : value + 1);
    for (const windowStart of tensorRows(spec.degree.map((value, axis) => value - windowShape[axis] + 1))) {
      const basisLabels = tensorRows(windowShape.map((value) => value - 1))
        .map((label) => label.map((value, axis) => value + windowStart[axis]));
      const map: GramMapEntry[] = [];
      for (let leftIndex = 0; leftIndex < basisLabels.length; leftIndex += 1) {
        for (let rightIndex = leftIndex; rightIndex < basisLabels.length; rightIndex += 1) {
          const left = basisLabels[leftIndex];
          const right = basisLabels[rightIndex];
          const target = left.map((value, axis) => value + right[axis] + spec.alpha[axis]);
          const baseWeight = target.reduce((product, value, axis) => product
            * binomial(spec.degree[axis], left[axis])
            * binomial(spec.degree[axis], right[axis])
            / binomial(targetDegree[axis], value), 1);
          const diagonal = sameLabel(left, right);
          map.push({
            target,
            kind: diagonal ? "diagonal" : "paired off-diagonal",
            pair: [[...left], [...right]],
            weight: diagonal ? baseWeight : 2 * baseWeight,
          });
        }
      }
      blocks.push({
        name: spec.name,
        generator: spec.label,
        generatorPowers: { alpha: [...spec.alpha], oneMinusAlpha: [...spec.oneMinusAlpha] },
        degree: [...spec.degree],
        windowStart,
        windowShape,
        psdDimension: basisLabels.length,
        map,
      });
    }
  }

  return { family, effectiveFamily, residualDegree, order, targetDegree, targetLabels: tensorRows(targetDegree), blocks };
}

/** Order Q₀, Q₁, Q₂, Q₁₂: fewer axes first, then the smaller axis number. */
const byAxes = (left: string, right: string) => left.length - right.length || (left < right ? -1 : Number(left > right));

/** Collect the windows of each generator term into one square array that a figure can draw. */
export function gramTerms(assembly: GramAssembly): GramTerm[] {
  return [...new Set(assembly.blocks.map((block) => block.name))].sort(byAxes).map((name) => {
    const blocks = assembly.blocks.filter((block) => block.name === name);
    const { degree, generator, generatorPowers, windowShape } = blocks[0];
    const labels = tensorRows(degree);
    const covered = (start: readonly number[], label: readonly number[]) =>
      label.every((value, axis) => value >= start[axis] && value < start[axis] + windowShape[axis]);
    const entries = labels.map((left) => labels.map((right) => {
      const target = left.map((value, axis) => value + right[axis] + generatorPowers.alpha[axis]);
      return {
        target,
        weight: target.reduce((product, value, axis) => product
          * binomial(degree[axis], left[axis]) * binomial(degree[axis], right[axis])
          / binomial(assembly.targetDegree[axis], value), 1),
        windows: blocks.filter((block) => covered(block.windowStart, left) && covered(block.windowStart, right)).length,
      };
    }));
    return { name, generator, degree, labels, entries, windowShape, windowCount: blocks.length };
  });
}

/** Gram entries that build the coefficient at one target label. Symmetric pairs are listed once with their doubled weight. */
export function gramIdentity(assembly: GramAssembly, target: readonly number[]): { name: string; pair: [number[], number[]]; weight: number }[] {
  const seen = new Map<string, { name: string; pair: [number[], number[]]; weight: number }>();
  for (const block of assembly.blocks) {
    for (const entry of block.map) {
      if (sameLabel(entry.target, target)) {
        seen.set(`${block.name}|${entry.pair.join("|")}`, { name: block.name, pair: entry.pair, weight: entry.weight });
      }
    }
  }
  return [...seen.values()].sort((left, right) => byAxes(left.name, right.name));
}

const gramCommands = { putinar: "usePutinar", sparseputinar: "useSpPut", sparsefullbox: "useSpBox", fullbox: "useFullBox" };

/** Read the Gram form. A blank order means the minimum, as in L.usePutinar(). `call` is MATLAB code, blank while a field is invalid. */
export function readGramDraft(draft: { family: GramFamily; axes: number; degree: string; order: string; window: string }): {
  model: GramAssembly | null;
  errors: FieldErrors<"degree" | "order" | "window">;
  call: string;
} {
  const errors: FieldErrors<"degree" | "order" | "window"> = {};
  const { family, axes } = draft;
  // shortcut: the drawing stays legible up to a 9 x 9 Gram matrix, so two parameters stop at order 2.
  const maximumOrder = axes === 1 ? 4 : 2;
  const residualDegree = readField(errors, "degree", () => readAxisNumbers(draft.degree, axes, 2 * maximumOrder, "Degree"));
  const order = readField(errors, "order", () => {
    const minimum = residualDegree && minimumGramOrder(residualDegree);
    if (draft.order.trim() === "") return minimum;
    const values = readAxisNumbers(draft.order, axes, maximumOrder, "Order");
    if (minimum && values.some((value, axis) => value < minimum[axis])) {
      throw new RangeError(`Order must be at least ${minimum.join(", ")} for degree ${residualDegree.join(", ")}.`);
    }
    return values;
  });
  const sparse = family === "sparseputinar" || family === "sparsefullbox";
  const windowSize = sparse
    ? readField(errors, "window", () => {
      const value = draft.window.trim() === "" ? Number.NaN : Number(plainNumberText(draft.window));
      if (!Number.isInteger(value) || value < 1 || value > 9) throw new RangeError("Window side must be a whole number from 1 to 9.");
      return value;
    })
    : undefined;
  if (!residualDegree || !order || Object.keys(errors).length > 0) return { model: null, errors, call: "" };
  const typedOrder = listed(draft.order);
  const orderText = typedOrder.length > 1 ? `[${typedOrder.join(" ")}]` : typedOrder[0];
  const call = `L.${gramCommands[family]}(${[windowSize, orderText].filter((value) => value !== undefined).join(", ")})`;
  return { model: buildGramAssembly({ family, residualDegree, order, windowSize }), errors, call };
}
