import { useDeferredValue, useMemo, useState } from "react";

import BernsteinPlot from "./BernsteinPlot.tsx";
import {
  bernsteinContributionsAt,
  bernsteinProduct,
  sampleBernstein,
} from "../lib/bernstein.ts";
import { formatNumber } from "../lib/bernstein-plot.ts";
import { replayEarlyEdits } from "../lib/early-edits.ts";
import {
  initialMultiplicationInput,
  maxMultiplicationCoefficients,
  updateMultiplicationInput,
} from "../lib/multiplication-input.ts";

/** Explore arbitrary finite Bernstein coefficient lists while retaining the last valid plot. */
export default function MultiplicationExplorer() {
  const [input, setInput] = useState(initialMultiplicationInput);
  const deferred = useDeferredValue(input.valid);
  const product = useMemo(
    () => bernsteinProduct(deferred.left, deferred.right),
    [deferred],
  );
  const m = deferred.left.length - 1;
  const n = deferred.right.length - 1;

  return (
    <figure className="diagram-frame interactive-figure" ref={replayEarlyEdits}>
      <div className="diagram-frame__body explorer-stack">
        <div className="coefficient-inputs">
          <label>
            P coefficients
            <input
              aria-describedby="coefficient-help p-error"
              aria-invalid={Boolean(input.errors.left)}
              value={input.leftText}
              onChange={(event) => setInput((current) => updateMultiplicationInput(current, "left", event.target.value))}
            />
            <span className="input-error" id="p-error" role="alert">{input.errors.left}</span>
          </label>
          <label>
            Q coefficients
            <input
              aria-describedby="coefficient-help q-error"
              aria-invalid={Boolean(input.errors.right)}
              value={input.rightText}
              onChange={(event) => setInput((current) => updateMultiplicationInput(current, "right", event.target.value))}
            />
            <span className="input-error" id="q-error" role="alert">{input.errors.right}</span>
          </label>
        </div>
        <p className="input-help" id="coefficient-help">
          Type 1 to {maxMultiplicationCoefficients} numbers per factor, separated by commas or spaces.
        </p>
        <BernsteinPlot
          ariaLabel={`Degree ${m} P and degree ${n} Q with their degree ${m + n} product`}
          controls={[
            { label: "Coefficients of P", coefficients: deferred.left, tone: "first" },
            { label: "Coefficients of Q", coefficients: deferred.right, tone: "second" },
            { label: "Coefficients of PQ", coefficients: product, tone: "result", filled: true },
          ]}
          series={[
            { label: `P · degree ${m}`, points: sampleBernstein(deferred.left), tone: "first" },
            { label: `Q · degree ${n}`, points: sampleBernstein(deferred.right), tone: "second" },
            { label: `PQ · degree ${m + n}`, points: sampleBernstein(product), tone: "result" },
          ]}
        />
        <p className="product-result"><strong>Result:</strong> <span>{`[${product.map((value) => formatNumber(value)).join(", ")}]`}</span></p>
        <div className="contribution-table" role="table" aria-label="Normalized Bernstein coefficient contributions">
          {product.map((value, k) => (
            <div role="row" key={k}>
              <strong role="cell">k = {k}</strong>
              <span role="cell">
                {bernsteinContributionsAt(deferred.left, deferred.right, k).map((term) => (
                  <span className="contribution-term" key={term.i}>
                    {`${formatNumber(term.weight)} × P[${term.i}] (${formatNumber(deferred.left[term.i])}) × Q[${term.j}] (${formatNumber(deferred.right[term.j])}) = ${formatNumber(term.value)}`}
                  </span>
                ))}
              </span>
              <code role="cell">{`C[${k}] = ${formatNumber(value)}`}</code>
            </div>
          ))}
        </div>
      </div>
      <figcaption>The degrees add. Coefficient C[k] of the product is a weighted average of the products P[i] × Q[j] with i + j = k, and the weights in each row sum to 1. While an input is invalid, the plot keeps the last valid pair.</figcaption>
    </figure>
  );
}
