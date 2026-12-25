import { useId, useMemo, useState } from "react";
import { formatNumber, hasModifier } from "../lib/bernstein-plot.ts";
import {
  buildCellBernsteinModel,
  type Matrix2,
  orderCellBernsteinTermsForAxes,
  pdmatCellData,
} from "../lib/cell-bernstein.ts";
import { replayEarlyEdits } from "../lib/early-edits.ts";
import { InlineMath } from "./RenderedMath.tsx";
import SettledStatus from "./SettledStatus.tsx";

const initial = { cell: 0, alpha1: 0.35, alpha2: 0.6, term: 4 };
const format = (value: number) => formatNumber(value, 4);

interface MathMarkup {
  globalLhs: string;
  globalMatrix: string;
  globalDomain: string;
  alpha1: string[];
  alpha2: string[];
  termBasis: string[];
  termWeightPrefix: string[];
  cells: Array<{
    domain: string;
    representationLhs: string;
    representationSum: string;
    basisDefinition: string;
    coefficientLabels: string[];
    coefficientValues: string[];
    valuePrefix: string;
  }>;
}

const matrixText = (matrix: Matrix2) => {
  const values = matrix.map(format);
  return `matrix ${values[0]}, ${values[1]}; ${values[2]}, ${values[3]}`;
};

function MatrixMath({ matrix }: { matrix: Matrix2 }) {
  return (
    <span
      aria-label={matrixText(matrix)}
      className="structured-math-matrix"
      role="math"
    >
      {matrix.map((value, index) => <span key={index}>{format(value)}</span>)}
    </span>
  );
}

/** Explore the tensor Bernstein expression stored independently on each physical cell. */
export default function CellBernsteinExpressionExplorer({ mathMarkup }: { mathMarkup: MathMarkup }) {
  const [selectedCell, setSelectedCell] = useState(initial.cell);
  const [alpha1, setAlpha1] = useState(initial.alpha1);
  const [alpha2, setAlpha2] = useState(initial.alpha2);
  const [selectedTerm, setSelectedTerm] = useState(initial.term);
  const id = useId();
  const model = useMemo(
    () => buildCellBernsteinModel(selectedCell, alpha1, alpha2),
    [selectedCell, alpha1, alpha2],
  );
  const cellMath = mathMarkup.cells[selectedCell];
  const sliderIndex = (value: number) => Math.round(value * 20);
  const displayedTerms = orderCellBernsteinTermsForAxes(model.terms);
  const term = model.terms[selectedTerm];
  const contribution: Matrix2 = [
    term.coefficient.values[0] * term.weight,
    term.coefficient.values[1] * term.weight,
    term.coefficient.values[2] * term.weight,
    term.coefficient.values[3] * term.weight,
  ];

  const selectCell = (index: number) => {
    setSelectedCell(index);
    document.getElementById(`${id}-cell-${index}`)?.focus();
  };

  return (
    <figure className="diagram-frame interactive-figure cell-basis-expression" ref={replayEarlyEdits}>
      <div className="diagram-frame__body">
        <div className="cell-basis-expression__global-formula formula-one-line">
          <InlineMath markup={mathMarkup.globalLhs} />
          <InlineMath markup={mathMarkup.globalMatrix} />
          <InlineMath markup={mathMarkup.globalDomain} />
        </div>
        <p className="cell-basis-expression__global-note">
          Each cell writes this one matrix function in its own local coordinates α₁ and α₂,
          which run from 0 to 1 across the cell. Choose a cell.
        </p>
        <div className="cell-basis-tabs" role="tablist" aria-label="Physical cell for the Bernstein expression">
          {pdmatCellData.map((cell, index) => (
            <button
              aria-controls={`${id}-panel`}
              aria-label={`Cell ${cell.c1}, rho 1 from ${index / 2} to ${(index + 1) / 2}, rho 2 from 0 to 1`}
              aria-selected={selectedCell === index}
              id={`${id}-cell-${index}`}
              key={cell.c1}
              onClick={() => setSelectedCell(index)}
              onKeyDown={(event) => {
                if (hasModifier(event)) return;
                if (["ArrowLeft", "ArrowUp"].includes(event.key)) {
                  event.preventDefault();
                  selectCell((index + pdmatCellData.length - 1) % pdmatCellData.length);
                }
                if (["ArrowRight", "ArrowDown"].includes(event.key)) {
                  event.preventDefault();
                  selectCell((index + 1) % pdmatCellData.length);
                }
                if (event.key === "Home" || event.key === "End") {
                  event.preventDefault();
                  selectCell(event.key === "Home" ? 0 : pdmatCellData.length - 1);
                }
              }}
              role="tab"
              tabIndex={selectedCell === index ? 0 : -1}
              type="button"
            >
              <strong>Cell {cell.c1}</strong>
              <InlineMath markup={mathMarkup.cells[index].domain} />
            </button>
          ))}
        </div>
        <section
          aria-labelledby={`${id}-cell-${selectedCell}`}
          className="cell-basis-panel"
          id={`${id}-panel`}
          role="tabpanel"
        >
          <div className="cell-basis-expression__formula formula-one-line">
            <InlineMath markup={cellMath.representationLhs} />
            <InlineMath markup={cellMath.representationSum} />
            <InlineMath markup={cellMath.basisDefinition} />
          </div>
          <div className="cell-basis-workspace">
            <div className="cell-basis-coordinate-frame">
              <strong className="cell-basis-coordinate-frame__title">Local coordinates</strong>
              <label className="cell-basis-axis cell-basis-axis--vertical">
                <InlineMath markup={mathMarkup.alpha2[sliderIndex(alpha2)]} />
                <input aria-label="alpha 2" aria-orientation="vertical" max="1" min="0" onChange={(event) => setAlpha2(Number(event.target.value))} step="0.05" type="range" value={alpha2} />
              </label>
              <div className="cell-basis-term-grid" aria-label="Select one Bernstein term. i1 increases to the right and i2 increases upward." role="group">
                {displayedTerms.map((item) => {
                  const storageIndex = model.terms.indexOf(item);
                  return (
                  <button
                    aria-label={`Basis term (${item.i},${item.j}), weight ${format(item.weight)}`}
                    aria-pressed={selectedTerm === storageIndex}
                    key={`${item.i}-${item.j}`}
                    onClick={() => setSelectedTerm(storageIndex)}
                    type="button"
                  >
                    <InlineMath markup={mathMarkup.termBasis[storageIndex]} />
                    <small>{format(item.weight)}</small>
                  </button>
                  );
                })}
              </div>
              <label className="cell-basis-axis cell-basis-axis--horizontal">
                <input aria-label="alpha 1" max="1" min="0" onChange={(event) => setAlpha1(Number(event.target.value))} step="0.05" type="range" value={alpha1} />
                <InlineMath markup={mathMarkup.alpha1[sliderIndex(alpha1)]} />
              </label>
              <p className="cell-basis-coordinate-frame__storage"><code>{`A.LocalValues{${model.cell.c1}}{1}`}</code> stores the nine coefficient matrices of this cell.</p>
              <button className="figure-reset" onClick={() => {
                setSelectedCell(initial.cell);
                setAlpha1(initial.alpha1);
                setAlpha2(initial.alpha2);
                setSelectedTerm(initial.term);
              }} type="button">Reset</button>
            </div>
            <aside className="cell-basis-readout">
              <strong>Selected term</strong>
              <p>
                <InlineMath markup={cellMath.coefficientLabels[selectedTerm]} />
                <InlineMath markup={cellMath.coefficientValues[selectedTerm]} />
              </p>
              <p><InlineMath markup={mathMarkup.termWeightPrefix[selectedTerm]} /><span className="structured-math-number">{format(term.weight)}</span></p>
              <span>Weighted contribution</span>
              <p><MatrixMath matrix={contribution} /></p>
              <span>Complete cell value</span>
              <p>
                <InlineMath markup={cellMath.valuePrefix} />
                <MatrixMath matrix={model.value} />
              </p>
              <SettledStatus text={`Basis term (${term.i},${term.j}) has weight ${format(term.weight)}. The cell value is the ${matrixText(model.value)}.`} />
            </aside>
          </div>
        </section>
      </div>
      <figcaption>
        Move α₁ and α₂ to choose a point of the cell. Each square shows the weight of one coefficient matrix at that point. The nine weights add up to 1, and the weighted sum of the nine matrices is the value of A.
      </figcaption>
    </figure>
  );
}
