import { useId, useState } from "react";

import BernsteinPlot from "./BernsteinPlot.tsx";
import { sampleBernstein } from "../lib/bernstein.ts";
import { formatNumber } from "../lib/bernstein-plot.ts";
import { replayEarlyEdits } from "../lib/early-edits.ts";
import { quadraticGram } from "../lib/gram-example.ts";
import { labelTint } from "./LabelPicker.tsx";
import SettledStatus from "./SettledStatus.tsx";
import { TermText } from "./TermText.tsx";

const target = [0.35, -0.15, 0.35];

/** Move the one free number of a Gram certificate and watch positive semidefiniteness come and go. */
export default function GramExampleExplorer() {
  const [q1, setQ1] = useState(0.2);
  const id = useId();
  const { offDiagonal, eigenvalues, feasible } = quadraticGram(target[0], q1);
  const eigenvalueText = `Eigenvalues of Q₀: ${formatNumber(eigenvalues[0], 3)} and ${formatNumber(eigenvalues[1], 3)}`;
  const verdict = feasible
    ? "Both matrices are PSD. This pair proves S ≥ 0 on the cell."
    : q1 < 0 ? "Q₁ is negative. This pair does not prove S ≥ 0." : "Q₀ has a negative eigenvalue. This pair does not prove S ≥ 0.";
  const cell = (label: number, value: number) => (
    <i style={labelTint([label], [2])}>{formatNumber(value, 4)}</i>
  );
  return (
    <figure aria-label="Gram certificate of alpha squared minus alpha plus 0.35" className="diagram-frame interactive-figure gram-example" ref={replayEarlyEdits}>
      <div className="diagram-frame__body explorer-stack">
        <BernsteinPlot
          ariaLabel="Target S with its three Bernstein coefficients 0.35, -0.15 and 0.35, and the two parts of its Gram certificate"
          controls={[{ label: "Coefficients of S", coefficients: target, tone: "first", showValues: true }]}
          includeY={[0, 0.5]}
          series={[
            { label: "S(α)", points: sampleBernstein(target), tone: "first" },
            { label: "zᵀQ₀z", points: sampleBernstein([target[0], offDiagonal, target[2]]), tone: "second" },
            { label: "q₁ part · q₁α(1−α)", points: sampleBernstein([0, q1 / 2, 0]), tone: "result" },
          ]}
          xLabel="α"
        />
        <div className="gram-example__work">
          <div className="gram-example__slider">
            <label htmlFor={id}>{`Free number q₁ = ${formatNumber(q1, 3)}`}</label>
            <input id={id} max={0.6} min={-0.2} onChange={(event) => setQ1(Number(event.target.value))} step={0.05} type="range" value={q1} />
          </div>
          <div className="gram-example__matrices">
            <div>Q₀ = <div aria-label={`Q₀ with rows ${formatNumber(target[0])}, ${formatNumber(offDiagonal, 4)} and ${formatNumber(offDiagonal, 4)}, ${formatNumber(target[2])}`} className="gram-matrix gram-matrix--values" role="img" style={{ gridTemplateColumns: "repeat(2, 4.2rem)" }}>
              {cell(0, target[0])}{cell(1, offDiagonal)}{cell(1, offDiagonal)}{cell(2, target[2])}
            </div></div>
            <div>Q₁ = <div aria-label={`Q₁ is the number ${formatNumber(q1, 3)}`} className="gram-matrix gram-matrix--values" role="img" style={{ gridTemplateColumns: "4.2rem" }}>{cell(1, q1)}</div></div>
          </div>
          <div className="gram-example__readout">
            <p>{eigenvalueText}</p>
            <p className={feasible ? "is-pass" : "is-fail"}>
              <TermText>{verdict}</TermText>
            </p>
            <SettledStatus text={`${eigenvalueText}. ${verdict}`} />
          </div>
        </div>
      </div>
      <figcaption>The two dashed parts always add up to S. The colors show which coefficient of S an entry feeds: C[0], C[1], or C[2]. The test succeeds for every q₁ from 0 to 0.4.</figcaption>
    </figure>
  );
}
