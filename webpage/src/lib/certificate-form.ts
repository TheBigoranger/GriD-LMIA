import type { FieldErrors } from "./assembly-plans.ts";
import { minimumGramOrder } from "./assembly-plans.ts";
import { plainNumberText } from "./bernstein.ts";
import {
  buildCertificateShape, parseRateBounds,
  type CertificateMode, type CertificateSelector, type CertificateShape,
} from "./manual-explorers.ts";

export interface CertificateDraft {
  cells: string;
  nPar: string;
  degree: string;
  matrixSize: string;
  /** True when the residual contains rhodiff(P) and therefore one row per rate vertex. */
  rates: boolean;
  rateBounds: string;
  mode: CertificateMode;
  increment: string;
  order: string;
  window: string;
}

export type CertificateField = Exclude<keyof CertificateDraft, "rates" | "mode">;

export interface CertificateReading {
  errors: FieldErrors<CertificateField>;
  /** Null while any visible field has a message. */
  result: { shape: CertificateShape; matrixSize: number; rateRows: number; call: string; transcript: string } | null;
}

export const initialCertificateDraft: CertificateDraft = {
  cells: "2", nPar: "1", degree: "2", matrixSize: "2", rates: false, rateBounds: "-1 1",
  mode: "semidefinite", increment: "1", order: "", window: "2",
};

/** Settings that belong to one certificate. Every other setting is ignored for it. */
export const certificateFields: Record<CertificateSelector, readonly ("increment" | "order" | "window")[]> = {
  direct: [], polya: ["increment"], putinar: ["order"], sparseputinar: ["window", "order"],
  sparsefullbox: ["window", "order"], fullbox: ["order"],
};

function matlabCall(selector: CertificateSelector, increment: number, order: string, window: number): string {
  switch (selector) {
    case "direct": return "L";
    case "polya": return `L.usePolya(${increment})`;
    case "putinar": return `L.usePutinar(${order})`;
    case "fullbox": return `L.useFullBox(${order})`;
    case "sparseputinar": return `L.useSpPut(${[window, order].filter((value) => value !== "").join(", ")})`;
    case "sparsefullbox": return `L.useSpBox(${[window, order].filter((value) => value !== "").join(", ")})`;
  }
}

/** Read the calculator inputs for one certificate and count what pdlmi stores for them. */
export function readCertificateDraft(selector: CertificateSelector, draft: CertificateDraft): CertificateReading {
  const errors: FieldErrors<CertificateField> = {};
  const integer = (field: CertificateField, name: string, min: number, max: number, note = ""): number => {
    const text = plainNumberText(draft[field]).trim();
    const value = /^\d+$/.test(text) ? Number(text) : Number.NaN;
    if (value >= min && value <= max) return value;
    errors[field] = `${name} must be a whole number from ${min} to ${max}${note}.`;
    return Number.NaN;
  };
  const cells = integer("cells", "Cells", 1, 12);
  const nPar = integer("nPar", "Parameters", 1, 3);
  const degree = integer("degree", "Degree", 0, 8);
  const matrixSize = integer("matrixSize", "Matrix size", 1, 4);

  let rateRows = 0;
  let bounds = "";
  if (draft.rates) {
    try {
      const rates = parseRateBounds(draft.rateBounds);
      if (nPar && rates.bounds.length !== nPar) {
        throw new RangeError(`Enter ${nPar} row${nPar === 1 ? "" : "s"}, one for each parameter.`);
      }
      rateRows = rates.vertices.length;
      bounds = `[${rates.bounds.map((row) => row.join(" ")).join("; ")}]`;
    } catch (reason) {
      errors.rateBounds = reason instanceof Error ? reason.message : "Check the rate bounds.";
    }
  }

  const uses = certificateFields[selector];
  const increment = uses.includes("increment") ? integer("increment", "Increment", 0, 8) : 0;
  const window = uses.includes("window") ? integer("window", "Window side", 1, 9) : 2;
  let order = 0;
  if (uses.includes("order")) {
    const minimum = degree >= 0 && nPar ? minimumGramOrder(Array(nPar).fill(degree))[0] : 0;
    order = draft.order.trim() === "" ? minimum : integer("order", "Order", minimum, 8, ", or blank for the minimum");
  }
  if (Object.keys(errors).length > 0) return { errors, result: null };

  const shape = buildCertificateShape({
    selector, cells, nPar, degree, matrixSize, mode: draft.mode, rateRows: Math.max(1, rateRows),
    order: selector === "polya" ? increment : order, cliqueSize: window, bandWidth: window,
  });
  const nodes = cells === 1 ? "[0 1]" : cells === 2 ? "[0 0.5 1]" : `linspace(0, 1, ${cells + 1})`;
  const size = draft.mode === "elementwise" ? `${matrixSize}, ${matrixSize}, grid, "full"` : `${matrixSize}, grid, "symmetric"`;
  const call = `selected = ${matlabCall(selector, increment, plainNumberText(draft.order).trim(), window)};`;
  const transcript = [
    "yalmip('clear')",
    `grid = {${[nodes, ...Array(nPar - 1).fill("[0 1]")].join(", ")}};`,
    `P = pdvar(${size}, Degree=${degree}${draft.rates ? `, RateBounds=${bounds}` : ""});`,
    `L = ${draft.rates ? "rhodiff(P) + P" : "P"} >= 0;`,
    call,
    "constraints = numel(selected.Constraints)",
  ].join("\n");
  return { errors, result: { shape, matrixSize, rateRows, call, transcript } };
}
