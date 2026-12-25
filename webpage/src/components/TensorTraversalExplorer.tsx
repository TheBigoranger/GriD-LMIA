import { useState, type KeyboardEvent } from "react";
import { hasModifier } from "../lib/bernstein-plot.ts";
import { replayEarlyEdits } from "../lib/early-edits.ts";
import { buildTensor, stepLattice } from "../lib/manual-explorers.ts";

const subscripts = "₁₂₃";
const nodeChoices = [2, 3, 4, 5];
const degreeChoices = [0, 1, 2, 3];
// The two-parameter example in the text above the figure.
const initial = { axes: 2, nodes: [3, 2, 3], degrees: [3, 1, 1], cell: 0, label: 0 };

interface LatticeProps {
  /** Number of squares along each axis. */
  counts: number[];
  /** Index tuples in storage order. */
  items: number[][];
  name: string;
  onSelect: (index: number) => void;
  selected: number;
  symbol: string;
  text: (item: number[]) => string;
  title: string;
}

/** Squares numbered in storage order: last axis upward, the axis before it to the right, a third axis as slices. */
function Lattice({ counts, items, name, onSelect, selected, symbol, text, title }: LatticeProps) {
  const axes = counts.length;
  const rows = axes === 1 ? 1 : counts[axes - 1];
  const across = Math.max(axes - 2, 0);
  const columns = counts[across];
  const size = rows * columns;
  const slices = Array.from({ length: items.length / size }, (_, slice) => slice * size);
  const center = (offset: number) => `${Math.floor(offset / rows) + 0.5},${rows - (offset % rows) - 0.5}`;

  const move = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (hasModifier(event)) return;
    const next = stepLattice(index, counts, event.key);
    if (next === null) return;
    event.preventDefault();
    onSelect(next);
    event.currentTarget.closest(".lattice-set")?.querySelectorAll("button")[next].focus();
  };

  return (
    <div className="lattice-panel">
      <strong>{title}</strong>
      <div aria-label={`${title}, numbered in storage order`} className="lattice-set" role="group">
        {slices.map((start) => (
          <div className="lattice" key={start}>
            {axes === 3 ? <span className="lattice__slice">{`${symbol}₁ = ${items[start][0]}`}</span> : null}
            {axes > 1 ? (
              <div aria-hidden="true" className="lattice__side">
                <i>{`${symbol}${subscripts[axes - 1]} ↑`}</i>
                {Array.from({ length: rows }, (_, row) => <span key={row}>{items[rows - 1 - row][axes - 1]}</span>)}
              </div>
            ) : null}
            <div className="lattice__squares" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
              <svg aria-hidden="true" preserveAspectRatio="none" viewBox={`0 0 ${columns} ${rows}`}>
                <polyline points={Array.from({ length: size }, (_, offset) => center(offset)).join(" ")} />
              </svg>
              {items.slice(start, start + size).map((item, offset) => {
                const index = start + offset;
                return (
                  <button
                    aria-label={`${name} ${text(item)}, number ${index + 1} in storage order`}
                    aria-pressed={selected === index}
                    key={index}
                    onClick={() => onSelect(index)}
                    onKeyDown={(event) => move(event, index)}
                    style={{ gridColumn: Math.floor(offset / rows) + 1, gridRow: rows - (offset % rows) }}
                    tabIndex={selected === index ? 0 : -1}
                    type="button"
                  >
                    <span>{index + 1}</span>
                  </button>
                );
              })}
            </div>
            <div aria-hidden="true" className="lattice__foot">
              {Array.from({ length: columns }, (_, column) => <span key={column}>{items[column * rows][across]}</span>)}
              <i>{`${symbol}${subscripts[across]} →`}</i>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Select a cell and a Bernstein label in two drawings that show the order used by LocalValues. */
export default function TensorTraversalExplorer() {
  const [state, setState] = useState(initial);
  const nodes = state.nodes.slice(0, state.axes);
  const degrees = state.degrees.slice(0, state.axes);
  const model = buildTensor(nodes, degrees);
  const cell = model.cells[state.cell];
  const label = model.labels[state.label];
  const cellText = `(${cell.join(", ")})`;
  const labelText = `[${label.join(", ")}]`;

  // A new shape renumbers the squares, so both selections restart at the first one.
  const reshape = (change: Partial<typeof initial>) => setState((old) => ({ ...old, cell: 0, label: 0, ...change }));
  const replace = (values: number[], axis: number, value: number) => values.map((old, index) => (index === axis ? value : old));
  const picker = (key: "nodes" | "degrees", choices: number[], symbol: string, name: string) => (
    <fieldset>
      <legend>{name}</legend>
      {state[key].slice(0, state.axes).map((value, axis) => (
        <label key={axis}>
          <span>{symbol}{subscripts[axis]}</span>
          {/* After Back the browser refills selects by position, so another number of axes would shift the values. */}
          <select
            aria-label={`${name}, axis ${axis + 1}`}
            autoComplete="off"
            onChange={(event) => reshape({ [key]: replace(state[key], axis, Number(event.target.value)) })}
            value={value}
          >
            {choices.map((choice) => <option key={choice}>{choice}</option>)}
          </select>
        </label>
      ))}
    </fieldset>
  );

  return (
    <figure className="diagram-frame interactive-figure tensor-traversal" ref={replayEarlyEdits}>
      <div className="diagram-frame__body explorer-stack">
        <div className="tensor-traversal__controls">
          <fieldset>
            <legend>Parameters</legend>
            <label>
              <span>ℓ</span>
              <select aria-label="Number of parameters" autoComplete="off" onChange={(event) => reshape({ axes: Number(event.target.value) })} value={state.axes}>
                {[1, 2, 3].map((count) => <option key={count}>{count}</option>)}
              </select>
            </label>
          </fieldset>
          {picker("nodes", nodeChoices, "k", "Nodes per axis")}
          {picker("degrees", degreeChoices, "m", "Degree per axis")}
          <button onClick={() => setState(initial)} type="button">Reset</button>
        </div>
        <div aria-live="polite" className="tensor-counts">
          <span><strong>{model.nodeCount}</strong> grid nodes{state.axes > 1 ? <small>{nodes.join(" × ")}</small> : null}</span>
          <span><strong>{model.cellCount}</strong> cells{state.axes > 1 ? <small>{nodes.map((count) => count - 1).join(" × ")}</small> : null}</span>
          <span><strong>{model.coefficientsPerCell}</strong> coefficients per cell{state.axes > 1 ? <small>{degrees.map((degree) => degree + 1).join(" × ")}</small> : null}</span>
        </div>
        <div className="lattice-panels">
          <Lattice
            counts={nodes.map((count) => count - 1)}
            items={model.cells}
            name="Cell"
            onSelect={(index) => setState((old) => ({ ...old, cell: index }))}
            selected={state.cell}
            symbol="c"
            text={(item) => `(${item.join(", ")})`}
            title="Cells of the grid"
          />
          <Lattice
            counts={degrees.map((degree) => degree + 1)}
            items={model.labels}
            name="Label"
            onSelect={(index) => setState((old) => ({ ...old, label: index }))}
            selected={state.label}
            symbol="i"
            text={(item) => `[${item.join(", ")}]`}
            title={`Labels inside cell ${cellText}`}
          />
        </div>
        <div aria-live="polite" className="explorer-readout">
          <p><code>{`A.LocalValues${cell.map((value) => `{${value}}`).join("")}{${state.label + 1}}`}</code><span>{` is the coefficient with label ${labelText} in cell ${cellText}.`}</span></p>
        </div>
      </div>
      <figcaption>Select a square with the mouse, or with Tab and the arrow keys. The number in a square is its position in storage order, and the line joins the squares in that order. The last index changes fastest. Changing a degree changes the labels but keeps the cells.</figcaption>
    </figure>
  );
}
