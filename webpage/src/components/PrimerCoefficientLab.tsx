import { useState } from "react";

import BernsteinPlot from "./BernsteinPlot.tsx";
import PrimerFigure from "./PrimerFigure.tsx";
import SettledStatus from "./SettledStatus.tsx";
import { dropNoise, sampleBernstein } from "../lib/bernstein.ts";
import { formatList, formatNumber } from "../lib/bernstein-plot.ts";
import { elevateBernstein } from "../lib/manual-explorers.ts";
import { judgePieces, setCoefficient, splitBernstein, type LabReport } from "../lib/primer-lab.ts";

const start = [[0.4, -0.15, 0.4]];
const maxDegree = 8;
const verdictNames = { proved: "Proved nonnegative", inconclusive: "Inconclusive", violated: "Violated" };

function explain({ verdict, negativeEnd, minimum }: LabReport, cell: string): string {
  if (verdict === "proved") return "Every coefficient is at least 0, so S is at least 0 on the whole cell.";
  if (verdict === "inconclusive") {
    return "A coefficient is negative while the curve stays at or above 0. Elevate or split to bring the coefficients closer to the same curve.";
  }
  if (negativeEnd) {
    return `The end coefficient ${formatNumber(negativeEnd.y, 4)} is the value of S at α = ${formatNumber(negativeEnd.x, 4)}${cell}, so the coefficients alone show the violation.`;
  }
  return `The curve itself goes below 0 and reaches ${formatNumber(minimum.y, 4)}. Neither elevation nor splitting changes the curve, so S has to change.`;
}

/** Drag the coefficients of S and compare the coefficient test with the curve. */
export default function PrimerCoefficientLab() {
  const [pieces, setPieces] = useState<number[][]>(start);
  const [plotKey, setPlotKey] = useState(0);
  const report = judgePieces(pieces);
  const degree = pieces[0].length - 1;
  const split = pieces.length > 1;
  const elevated = degree >= maxDegree;
  // After a split each plot has its own α, so positions name the cell that they refer to.
  const cell = split ? " of the full cell" : "";
  // A new key gives the plots a fresh vertical range.
  const replace = (next: number[][]) => {
    setPieces(next.map((row) => row.map((value) => dropNoise(value, Math.max(...row.map(Math.abs))))));
    setPlotKey((key) => key + 1);
  };
  const lowPiece = Math.min(pieces.length - 1, Math.floor(report.minimum.x * pieces.length));

  return (
    <PrimerFigure
      caption="The starting row (0.4, −0.15, 0.4) belongs to a curve whose minimum is 0.125, so the failed test is inconclusive. One elevation gives (0.4, 0.0333, 0.0333, 0.4), and one split gives (0.4, 0.125, 0.125) and (0.125, 0.125, 0.4). Both prove S ≥ 0."
      task="Drag a square up or down, or select it with Tab and press the arrow keys, then use the buttons to describe the same curve with more coefficients."
    >
      <div className="primer-buttons">
        <button aria-disabled={elevated} onClick={() => elevated || replace(pieces.map((row) => elevateBernstein(row, 1)))} type="button">
          {elevated ? `Degree ${maxDegree} is the limit here` : "Elevate"}
        </button>
        <button aria-disabled={split} onClick={() => split || replace(splitBernstein(pieces[0]))} type="button">
          {split ? "The cell is split" : "Split the cell"}
        </button>
        <button onClick={() => replace(start)} type="button">Reset</button>
      </div>
      <div className={split ? "primer-pair" : undefined}>
        {pieces.map((row, piece) => (
          <div className="primer-plot" key={`${plotKey}-${piece}`}>
            {split ? <p className="primer-plot__title">{piece === 0 ? "Left half" : "Right half"}</p> : null}
            <BernsteinPlot
              ariaLabel={`${split ? (piece === 0 ? "Left half of S" : "Right half of S") : "Target S on cell 1"} with ${row.length} draggable coefficients. The dot marks the minimum of the curve.`}
              controls={[{
                label: `Coefficients, degree ${degree}`,
                coefficients: row,
                tone: "second",
                symbol: split ? (piece === 0 ? "Left S" : "Right S") : "S",
                hull: true,
                showValues: degree < 5,
                onChange: (index, value) => setPieces((old) => setCoefficient(old, piece, index, value)),
              }]}
              includeY={[0, ...pieces.flat()]}
              marker={piece === lowPiece ? { x: report.minimum.x * pieces.length - piece, y: report.minimum.y } : undefined}
              series={[{ label: "S(α)", points: sampleBernstein(row), tone: "first", shortLabel: "S" }]}
              xLabel="α"
            />
          </div>
        ))}
      </div>
      <div className="elevation-readout primer-verdict" data-verdict={report.verdict}>
        <p><strong>{`${verdictNames[report.verdict]}.`}</strong> <span>{explain(report, cell)}</span></p>
        <dl>
          <div><dt>Smallest coefficient</dt><dd>{formatNumber(report.minCoefficient, 4)}</dd><dd>{`${pieces.length * (degree + 1)} inequalities tested`}</dd></div>
          <div><dt>True minimum of S</dt><dd>{formatNumber(Math.abs(report.minimum.y) < 1e-10 ? 0 : report.minimum.y, 4)}</dd><dd>{`at α = ${formatNumber(report.minimum.x, 3)}${cell}`}</dd></div>
          <div><dt>Coefficients</dt>{pieces.map((row, piece) => <dd className="primer-row" key={piece}>{`(${formatList(row, 3)})`}</dd>)}</div>
        </dl>
        <SettledStatus text={`${verdictNames[report.verdict]}. ${explain(report, cell)} Smallest coefficient: ${formatNumber(report.minCoefficient, 4)}.`} />
      </div>
    </PrimerFigure>
  );
}
