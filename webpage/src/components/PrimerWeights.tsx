import { useState } from "react";

import BernsteinPlot from "./BernsteinPlot.tsx";
import PrimerFigure from "./PrimerFigure.tsx";
import SettledStatus from "./SettledStatus.tsx";
import { formatNumber } from "../lib/bernstein-plot.ts";
import { bernsteinBasisWeights, evaluateBernstein, sampleBernstein } from "../lib/bernstein.ts";

const coefficients = [1, 2, 2];
const names = ["B₀", "B₁", "B₂"];
const formulas = ["(1 − α)²", "2(1 − α)α", "α²"];
const tones = ["first", "second", "result"] as const;
const weightCurves = coefficients.map((_, label) => ({
  label: `${names[label]} = ${formulas[label]}`,
  points: sampleBernstein(coefficients.map((__, index) => Number(index === label))),
  shortLabel: names[label],
  tone: tones[label],
}));

/** Read one curve value as a weighted average of its three coefficients. */
export default function PrimerWeights() {
  const [alpha, setAlpha] = useState(0.25);
  const weights = bernsteinBasisWeights(2, alpha);
  const value = evaluateBernstein(coefficients, alpha);
  const average = `At α = ${formatNumber(alpha, 4)} the value is ${weights.map((weight, label) =>
    `${formatNumber(weight, 4)} · ${coefficients[label]}`).join(" + ")} = `;
  const remark = ", a weighted average of 1, 2, and 2.";

  return (
    <PrimerFigure
      caption="At α = 0.25 the weights are 0.5625, 0.375, and 0.0625. They sum to 1 and turn the coefficients (1, 2, 2) into the curve value 1.4375."
      task="Drag the vertical line in either plot, or select its dot with Tab and press the arrow keys."
    >
      <div className="primer-pair">
        <div className="primer-plot">
          <p className="primer-plot__title">The three weights (dot: their sum)</p>
          <BernsteinPlot
            ariaLabel="Degree-two Bernstein weights. The dot at height 1 is the sum of the three weights."
            includeY={[0, 1]}
            marker={{ x: alpha, y: 1 }}
            markerLabel="α, sum of the weights"
            onMarkerChange={setAlpha}
            series={weightCurves}
            xLabel="α"
          />
        </div>
        <div className="primer-plot">
          <p className="primer-plot__title">The curve with coefficients (1, 2, 2)</p>
          <BernsteinPlot
            ariaLabel="Curve q on cell 1 with its three coefficients and the hull that contains it"
            controls={[{ label: "Coefficients", coefficients, tone: "second", hull: true, showValues: true }]}
            marker={{ x: alpha, y: value }}
            markerLabel="α, value of q"
            onMarkerChange={setAlpha}
            series={[{ label: "q(α)", points: sampleBernstein(coefficients), tone: "first", shortLabel: "q" }]}
            xLabel="α"
          />
        </div>
      </div>
      <div aria-hidden="true" className="primer-bars">
        {weights.map((weight, label) => (
          <div className={`plot-tone--${tones[label]}`} key={label}>
            <strong>{names[label]}</strong>
            <span className="primer-bars__track"><i style={{ width: `${100 * weight}%` }} /></span>
            <span className="primer-bars__term">{`${weight.toFixed(4)} × ${coefficients[label]}`}</span>
          </div>
        ))}
      </div>
      <p className="primer-readout"><span>{average}</span><strong>{formatNumber(value, 5)}</strong>{remark}</p>
      <SettledStatus text={average + formatNumber(value, 5) + remark} />
    </PrimerFigure>
  );
}
