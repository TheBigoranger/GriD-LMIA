import { useId, useState, type CSSProperties } from "react";
import { hasModifier } from "../lib/bernstein-plot.ts";
import { orderCellBernsteinTermsForAxes, pdmatCellData as cells } from "../lib/cell-bernstein.ts";
import { DisplayMath, InlineMath } from "./RenderedMath.tsx";

const nodeValues = { x: [0, 0.5, 1], y: [0, 1] };

interface Props {
  mathMarkup: {
    formula: string;
    basis: string;
    axis: { x: string[]; y: string[] };
    cells: Array<{
      selection: string;
      domain: string;
      button: string;
      coefficients: Array<{ label: string; value: string }>;
      degree: string;
      bernstein: string;
    }>;
  };
}

/** Fixed nodes of one axis with their values and symbols. */
function NodeAxis({ markup, values, vertical = false }: { markup: string[]; values: number[]; vertical?: boolean }) {
  return (
    <div className={`node-axis node-axis--fixed ${vertical ? "node-axis--vertical" : "node-axis--horizontal"}`}>
      {values.map((value, index) => (
        <span aria-hidden="true" className="node-axis__label" key={value} style={{ "--at": value } as CSSProperties}>
          <b>{value}</b>
          <InlineMath markup={markup[index]} />
        </span>
      ))}
    </div>
  );
}

/** Select one of the two cells that store A's degree-two data. */
export default function CellStorageExplorer({ mathMarkup }: Props) {
  const [selected, setSelected] = useState(0);
  const groupId = useId();
  const cell = cells[selected];
  const cellMath = mathMarkup.cells[selected];
  const lattice = orderCellBernsteinTermsForAxes(cell.coefficients.map((_, index) => (
    { index, i: Math.floor(index / 3), j: index % 3 }
  )));
  // Cell 1 meets cell 2 at its last i1 column, and cell 2 meets cell 1 at its first.
  const sharedColumn = selected === 0 ? 2 : 0;

  const move = (index: number, key: string) => {
    const next = ["ArrowLeft", "ArrowUp"].includes(key)
      ? (index + cells.length - 1) % cells.length
      : (index + 1) % cells.length;
    setSelected(next);
    document.getElementById(`${groupId}-${next}`)?.focus();
  };

  return (
    <figure className="diagram-frame interactive-figure">
      <div className="diagram-frame__body cell-explorer">
        <div className="cell-stage-layout">
          <section
            aria-labelledby={`${groupId}-matrix-heading`}
            className="cell-stage cell-stage--matrix"
            data-cell-stage="matrix"
          >
            <header className="cell-stage__heading">
              <strong id={`${groupId}-matrix-heading`}>Known matrix and cell selector</strong>
              <div className="cell-formula-one-line">
                <DisplayMath className="formula-block formula-one-line" markup={mathMarkup.formula} />
              </div>
            </header>
            <div className="cell-grid-panel">
              <div className="partition-two">
                <NodeAxis markup={mathMarkup.axis.y} values={nodeValues.y} vertical />
                <div
                  aria-label="Select one of the two cells with the arrow keys"
                  className="partition-cells"
                  role="group"
                  style={{ gridTemplateColumns: "1fr 1fr" }}
                >
                  {cells.map((item, index) => (
                    <button
                      aria-label={`Cell (${item.c1}, 1), rho 1 from ${index / 2} to ${(index + 1) / 2}, rho 2 from 0 to 1`}
                      aria-pressed={selected === index}
                      id={`${groupId}-${index}`}
                      key={item.c1}
                      onClick={() => setSelected(index)}
                      onKeyDown={(event) => {
                        if (!hasModifier(event) && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
                          event.preventDefault();
                          move(index, event.key);
                        }
                      }}
                      type="button"
                    >
                      <InlineMath markup={mathMarkup.cells[index].button} />
                    </button>
                  ))}
                </div>
                <NodeAxis markup={mathMarkup.axis.x} values={nodeValues.x} />
              </div>
            </div>
          </section>

          <section
            aria-labelledby={`${groupId}-coefficients-heading`}
            className="cell-stage cell-stage--coefficients"
            data-cell-stage="coefficients"
          >
            <header className="cell-stage__heading cell-stage__heading--selection">
              <strong id={`${groupId}-coefficients-heading`}>Selected cell and coefficient lattice</strong>
              <div aria-live="polite">
                <p><strong>Selected cell:</strong>{" "}<InlineMath markup={cellMath.selection} /></p>
                <p><strong>Physical domain:</strong>{" "}<InlineMath markup={cellMath.domain} /></p>
                <p className="cell-storage-path"><strong>Storage:</strong> <code>A.LocalValues{'{'}{cell.c1}{'}'}{'{'}1{'}'}</code> is a row of nine matrices. The number in braces under each matrix is its position in that row.</p>
              </div>
            </header>
            <div className="cell-coefficient-flow">
              <div className="coefficient-lattice">
                <i aria-hidden="true" className="coefficient-lattice__side">i₂ ↑</i>
                <div className="cell-coeffs" aria-label={`Nine degree-two coefficient matrices in cell (${cell.c1}, 1)`} role="group">
                  {lattice.map(({ index, i }) => (
                    <span className={i === sharedColumn ? "is-shared" : undefined} key={`${cell.c1}-${index}`}>
                      <small><InlineMath markup={cellMath.coefficients[index].label} /></small>
                      <div className="cell-coeff-math"><InlineMath markup={cellMath.coefficients[index].value} /></div>
                      <code>{`{${index + 1}}`}</code>
                    </span>
                  ))}
                </div>
                <i aria-hidden="true" className="coefficient-lattice__foot">i₁ →</i>
              </div>
              <p className="coefficient-lattice__note">The marked column belongs to the shared edge <span>ρ₁ = 0.5</span>. Both cells store the same three matrices there.</p>
            </div>
          </section>

          <section
            aria-labelledby={`${groupId}-basis-heading`}
            className="cell-stage cell-stage--basis"
            data-cell-stage="basis"
          >
            <header className="cell-stage__heading">
              <a className="cell-basis-link" href="https://en.wikipedia.org/wiki/Bernstein_polynomial" id={`${groupId}-basis-heading`}>Bernstein basis and final representation</a>
              <div className="cell-formula-one-line">
                <DisplayMath className="formula-block formula-one-line" markup={mathMarkup.basis} />
              </div>
            </header>
            <aside className="cell-bernstein-readout" aria-label="Bernstein representation of the selected matrix">
              <div className="cell-bernstein-formula-group">
                <DisplayMath className="formula-block formula-one-line" markup={cellMath.degree} />
                <div className="cell-formula-one-line">
                  <DisplayMath
                    className="cell-bernstein-formula formula-block formula-one-line"
                    markup={cellMath.bernstein}
                  />
                </div>
              </div>
            </aside>
          </section>
        </div>
      </div>
      <figcaption>For <code>grid = {'{'}[0 0.5 1], [0 1]{'}'}</code>, the known matrix <code>A</code> has two cells. Click a cell to see its degree-two coefficients. The coefficient with label <span>(i₁, i₂)</span> sits where that label points in the cell: <span>i₁</span> to the right and <span>i₂</span> upward.</figcaption>
    </figure>
  );
}
