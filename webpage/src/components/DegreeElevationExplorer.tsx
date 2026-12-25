import { useId, useMemo, useState } from "react";

import BernsteinPlot from "./BernsteinPlot.tsx";
import SettledStatus from "./SettledStatus.tsx";
import { sampleBernstein } from "../lib/bernstein.ts";
import { formatList, formatNumber } from "../lib/bernstein-plot.ts";
import { replayEarlyEdits } from "../lib/early-edits.ts";
import { buildElevation, maxElevationCoefficients, type ElevationVerdict } from "../lib/manual-explorers.ts";
import { COEFFICIENT_TOLERANCE } from "../lib/polya-ladder.ts";

const initialCoefficients = "0.4, -0.15, 0.4";
const initialIncrement = 1;
const presets = [
  { row: initialCoefficients, note: "one step is enough" },
  { row: "1, -1, 3", note: "two steps" },
  { row: "2, 1, -0.1", note: "curve goes below 0" },
  { row: "1, -1, 1", note: "curve touches 0" },
];
const verdictText: Record<ElevationVerdict, string> = {
  passes: "Every elevated coefficient is at least 0, so the curve is at least 0 on the whole interval.",
  inconclusive: "Inconclusive: an elevated coefficient is negative while the curve stays above 0. Raise d to bring the coefficients closer to the curve.",
  negative: "The curve goes below 0, so the test fails at every d.",
  touches: "The curve touches 0. Elevation can fail at every d in this case.",
};

/** Drag the coefficients of one row and watch its elevated coefficients approach the curve. */
export default function DegreeElevationExplorer() {
  const [text, setText] = useState(initialCoefficients);
  const [row, setRow] = useState(initialCoefficients);
  const [increment, setIncrement] = useState(initialIncrement);
  const [preset, setPreset] = useState(0);
  const [error, setError] = useState("");
  const id = useId();
  const model = useMemo(() => buildElevation(row, increment), [row, increment]);
  const degree = model.original.length - 1;
  const originalPasses = Math.min(...model.original) >= -COEFFICIENT_TOLERANCE;

  const update = (next: string) => {
    setText(next);
    try {
      buildElevation(next, 0);
      setRow(next);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Enter finite numbers.");
    }
  };
  const moveCoefficient = (index: number, value: number) => {
    update(model.original.map((old, label) => (label === index ? value : old)).join(", "));
  };
  const load = (next: string) => {
    update(next);
    setIncrement(initialIncrement);
    // A new key gives the plot a fresh vertical range for the new example.
    setPreset((count) => count + 1);
  };

  return (
    <figure className="diagram-frame interactive-figure elevation-explorer" ref={replayEarlyEdits}>
      <div className="diagram-frame__body explorer-stack">
        <div className="elevation-presets" role="group" aria-label="Example coefficient rows">
          {presets.map((item) => (
            <button aria-pressed={row === item.row} key={item.row} onClick={() => load(item.row)} type="button">
              <code>({item.row})</code> {item.note}
            </button>
          ))}
        </div>
        <div className="coefficient-inputs">
          <label>
            <span>{`Coefficients of S, degree ${degree}`}</span>
            <input
              aria-describedby={`${id}-help ${id}-error`}
              aria-invalid={Boolean(error)}
              onChange={(event) => update(event.target.value)}
              value={text}
            />
            <span className="input-error" id={`${id}-error`} role="alert">{error}</span>
          </label>
          <label>
            <span>{`Elevation d = ${increment}: degree ${degree} → ${degree + increment}`}</span>
            <input
              aria-valuetext={`d = ${increment}, degree ${degree + increment}`}
              max={8}
              min={0}
              onChange={(event) => setIncrement(Number(event.target.value))}
              step={1}
              type="range"
              value={increment}
            />
          </label>
        </div>
        <p className="input-help" id={`${id}-help`}>
          Drag a square up or down, or select it with Tab and press the arrow keys. You can also type 1 to {maxElevationCoefficients} numbers.
        </p>
        <BernsteinPlot
          ariaLabel={`Curve S with its ${degree + 1} coefficients and the ${degree + increment + 1} coefficients after elevation`}
          controls={[
            { label: `Degree ${degree}, draggable`, coefficients: model.original, tone: "second", symbol: "C", showValues: degree < 5, onChange: moveCoefficient },
            { label: `Elevated to degree ${degree + increment}`, coefficients: model.elevated, tone: "result", filled: true },
          ]}
          includeY={[0]}
          key={preset}
          series={[{ label: "S(α)", points: sampleBernstein(model.original), tone: "first" }]}
          xLabel="α"
        />
        <div className="elevation-readout">
          <dl>
            <div><dt>{`Min coefficient, degree ${degree}`}</dt><dd>{formatNumber(Math.min(...model.original), 4)}</dd><dd>{`Direct test ${originalPasses ? "passes" : "fails"}`}</dd></div>
            <div><dt>{`Min coefficient, degree ${degree + increment}`}</dt><dd>{formatNumber(model.minimum, 4)}</dd><dd>{`Direct test ${model.verdict === "passes" ? "passes" : "fails"}`}</dd></div>
            <div><dt>Min of the curve</dt><dd>{formatNumber(model.curveMinimum.y, 4)}</dd><dd>{`at α = ${formatNumber(model.curveMinimum.x, 3)}`}</dd></div>
          </dl>
          <p>{verdictText[model.verdict]}</p>
          <SettledStatus text={`Smallest coefficient at degree ${degree + increment}: ${formatNumber(model.minimum, 4)}. ${verdictText[model.verdict]}`} />
        </div>
        <p className="elevation-row"><span>Elevated row</span> <code>{`[${formatList(model.elevated, 4)}]`}</code></p>
      </div>
      <figcaption>Elevation keeps the curve and moves the coefficients toward it. The Direct test for S ≥ 0 requires every coefficient to be at least 0. It can fail at a low degree and pass at a higher one. While the input is invalid, the plot and the results keep the last valid row.</figcaption>
    </figure>
  );
}
