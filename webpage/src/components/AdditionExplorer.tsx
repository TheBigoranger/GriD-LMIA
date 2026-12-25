import { useDeferredValue, useMemo, useState } from "react";

import BernsteinPlot from "./BernsteinPlot.tsx";
import {
  alignAndAdd,
  initialAdditionInput,
  maxAdditionCoefficients,
  updateAdditionInput,
} from "../lib/addition-input.ts";
import { sampleBernstein } from "../lib/bernstein.ts";
import { formatList, formatNumber } from "../lib/bernstein-plot.ts";
import { replayEarlyEdits } from "../lib/early-edits.ts";

/** Explore exact common-degree addition while retaining the last valid plot. */
export default function AdditionExplorer() {
  const [input, setInput] = useState(initialAdditionInput);
  const deferred = useDeferredValue(input.valid);
  const aligned = useMemo(
    () => alignAndAdd(deferred.left, deferred.right),
    [deferred],
  );
  const degree = aligned.sum.length - 1;

  return (
    <figure className="diagram-frame interactive-figure" ref={replayEarlyEdits}>
      <div className="diagram-frame__body explorer-stack">
        <div className="coefficient-inputs">
          <label>
            A coefficients
            <input
              aria-describedby="addition-help addition-a-error"
              aria-invalid={Boolean(input.errors.left)}
              value={input.leftText}
              onChange={(event) => setInput((current) => updateAdditionInput(current, "left", event.target.value))}
            />
            <span className="input-error" id="addition-a-error" role="alert">{input.errors.left}</span>
          </label>
          <label>
            B coefficients
            <input
              aria-describedby="addition-help addition-b-error"
              aria-invalid={Boolean(input.errors.right)}
              value={input.rightText}
              onChange={(event) => setInput((current) => updateAdditionInput(current, "right", event.target.value))}
            />
            <span className="input-error" id="addition-b-error" role="alert">{input.errors.right}</span>
          </label>
        </div>
        <p className="input-help" id="addition-help">
          Type 1 to {maxAdditionCoefficients} numbers per row, separated by commas or spaces. The rows may have different lengths.
        </p>
        <section className="addition-readout" aria-live="polite">
          <p><span>Common degree</span><code>{degree}</code></p>
          <p><span>Elevated A</span><code>{`[${formatList(aligned.left)}]`}</code></p>
          <p><span>Elevated B</span><code>{`[${formatList(aligned.right)}]`}</code></p>
          <p><span>A + B</span><code>{`[${aligned.sum.map((value) => formatNumber(value)).join(", ")}]`}</code></p>
        </section>
        <BernsteinPlot
          ariaLabel={`A, B, and their sum, each with its ${degree + 1} coefficients of degree ${degree}`}
          controls={[
            { label: `Coefficients of A at degree ${degree}`, coefficients: aligned.left, tone: "first" },
            { label: `Coefficients of B at degree ${degree}`, coefficients: aligned.right, tone: "second" },
            { label: "Coefficients of A + B", coefficients: aligned.sum, tone: "result", filled: true },
          ]}
          series={[
            { label: "A", points: sampleBernstein(aligned.left), tone: "first" },
            { label: "B", points: sampleBernstein(aligned.right), tone: "second" },
            { label: "A + B", points: sampleBernstein(aligned.sum), tone: "result" },
          ]}
        />
      </div>
      <figcaption>Elevation gives both rows the same number of coefficients. Points in the same column then add, so each filled diamond has the height of the circle plus the height of the square. While an input is invalid, the plot keeps the last valid pair.</figcaption>
    </figure>
  );
}
