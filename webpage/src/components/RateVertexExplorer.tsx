import { useId, useState } from "react";
import { formatNumber } from "../lib/bernstein-plot.ts";
import { replayEarlyEdits } from "../lib/early-edits.ts";
import { fitProjection, mapProjection, projectPoint } from "../lib/grid-partition.ts";
import { parseRateBounds, type RateVertexModel } from "../lib/manual-explorers.ts";
import { boxEdges, rateLabelMargin, rateRowFormula, rateScale } from "../lib/rate-rows.ts";
import { useSvgCanvas } from "../lib/use-svg-canvas.ts";

const subscripts = "₁₂₃";
const initialBounds = "[-1 2; -3 5]";
const presets = [
  { bounds: initialBounds, note: "two rates" },
  { bounds: "[-0.1 0.1]", note: "one rate" },
  { bounds: "[1 1; -3 5]", note: "first rate fixed" },
  { bounds: "[-1 1; -2 2; 0 4]", note: "three rates" },
];
const margin = { right: 40, top: 30, bottom: 44 };

/** Pixel positions of the vertices. One or two rates use true scales, and three use a fixed projection. */
function layout({ bounds, vertices }: RateVertexModel, width: number, height: number) {
  const left = rateLabelMargin((bounds[1] ?? []).map((rate) => formatNumber(rate, 4)));
  const right = width - margin.right;
  const bottom = height - margin.bottom;
  if (bounds.length === 3) {
    const corner = (vertex: readonly number[]) => projectPoint(
      vertex.map((rate, axis) => {
        const [lower, upper] = bounds[axis];
        if (lower === upper) return 0.5;
        return rate === lower ? 0 : 1;
      }) as [number, number, number],
      -28,
      22,
    );
    const cube = [0, 1].flatMap((x) => [0, 1].flatMap((y) => [0, 1].map((z) => projectPoint([x, y, z], -28, 22))));
    const fit = fitProjection(cube, { width, height }, 34, 13);
    return { points: vertices.map((vertex) => mapProjection(corner(vertex), fit)), scales: null, left, right, bottom };
  }
  const scales = bounds.map(([lower, upper]) => rateScale(lower, upper));
  const x = (rate: number) => left + scales[0].position(rate) * (right - left);
  const y = (rate: number) => bottom - scales[1].position(rate) * (bottom - margin.top);
  const points = vertices.map((vertex) => ({ x: x(vertex[0]), y: scales.length > 1 ? y(vertex[1]) : (margin.top + bottom) / 2 }));
  return { points, scales: { x, y, zeros: scales.map((scale) => scale.zero) }, left, right, bottom };
}

function RateBox({ model, onSelect, selected }: { model: RateVertexModel; onSelect: (index: number) => void; selected: number }) {
  const [svgRef, { width, height }] = useSvgCanvas({ width: 340, height: 288 });
  const { bounds, vertices } = model;
  const { points, scales, left, right, bottom } = layout(model, width, height);
  const edges = boxEdges(vertices);
  const zeroX = scales?.zeros[0] ?? null;
  const zeroY = scales?.zeros[1] ?? null;
  // Zero gets its own tick label only where it stays clear of the labels of the bounds.
  const labelsZero = (axis: number) => {
    const { position, zero } = rateScale(...bounds[axis]);
    return zero !== null && bounds[axis].every((rate) => Math.abs(position(rate) - zero) > 0.15);
  };
  const distinct = (axis: number) => [...new Set(bounds[axis])];
  return (
    <svg
      aria-label={`Rate box with ${vertices.length} numbered ${vertices.length === 1 ? "vertex" : "vertices"}. Vertex ${selected + 1} is selected.`}
      className="rate-box"
      ref={svgRef}
      role="img"
      viewBox={`0 0 ${width} ${height}`}
    >
      {scales ? (
        <g>
          <path className="rate-box__axis" d={`M${left - 24} ${bottom + 22}H${right + 12}${bounds.length > 1 ? `M${left - 24} ${bottom + 22}V${margin.top - 12}` : ""}`} />
          {zeroX === null ? null : <line className="rate-box__zero" x1={scales.x(0)} x2={scales.x(0)} y1={margin.top - 12} y2={bottom + 22} />}
          {bounds.length > 1 && zeroY !== null ? <line className="rate-box__zero" x1={left - 24} x2={right + 12} y1={scales.y(0)} y2={scales.y(0)} /> : null}
          {labelsZero(0) ? <text textAnchor="middle" x={scales.x(0)} y={bottom + 37}>0</text> : null}
          {bounds.length > 1 && labelsZero(1) ? <text textAnchor="end" x={left - 30} y={scales.y(0) + 4}>0</text> : null}
          {distinct(0).map((rate) => <text key={rate} textAnchor="middle" x={scales.x(rate)} y={bottom + 37}>{formatNumber(rate, 4)}</text>)}
          {bounds.length > 1 ? distinct(1).map((rate) => <text key={rate} textAnchor="end" x={left - 30} y={scales.y(rate) + 4}>{formatNumber(rate, 4)}</text>) : null}
          <text className="rate-box__name" x={right + 15} y={bottom + 16}>ρ̇₁</text>
          {bounds.length > 1 ? <text className="rate-box__name" x={left - 32} y={margin.top - 16}>ρ̇₂</text> : null}
        </g>
      ) : null}
      {scales && vertices.length === 4 ? (
        <polygon className="rate-box__area" points={[0, 1, 3, 2].map((index) => `${points[index].x},${points[index].y}`).join(" ")} />
      ) : null}
      {edges.map(([from, to]) => (
        <line className="rate-box__edge" key={`${from}-${to}`} x1={points[from].x} x2={points[to].x} y1={points[from].y} y2={points[to].y} />
      ))}
      {/* In a projection the edges at vertex 1 carry the axis names. */}
      {scales ? null : edges.filter(([from]) => from === 0).map(([, to]) => (
        <text className="rate-box__name rate-box__name--edge" key={to} textAnchor="middle" x={0.65 * points[0].x + 0.35 * points[to].x} y={0.65 * points[0].y + 0.35 * points[to].y + 5}>
          ρ̇{subscripts[vertices[to].findIndex((rate, axis) => rate !== vertices[0][axis])]}
        </text>
      ))}
      {points.map((point, index) => (
        <g className={`rate-box__vertex${index === selected ? " is-selected" : ""}`} key={index} onClick={() => onSelect(index)}>
          <circle cx={point.x} cy={point.y} r="13" />
          <text textAnchor="middle" x={point.x} y={point.y + 5}>{index + 1}</text>
        </g>
      ))}
    </svg>
  );
}

/** Type rate bounds and see the vertices of the rate box in the order of the stored rows. */
export default function RateVertexExplorer() {
  const [text, setText] = useState(initialBounds);
  const [selected, setSelected] = useState(0);
  const id = useId();
  let model: RateVertexModel | null = null;
  let error = "";
  try {
    model = parseRateBounds(text);
  } catch (reason) {
    error = reason instanceof Error ? reason.message : "Invalid rate bounds.";
  }
  const update = (next: string) => {
    setText(next);
    setSelected(0);
  };
  const fixed = model?.bounds.flatMap(([lower, upper], axis) => (lower === upper ? [`ρ̇${subscripts[axis]}`] : [])) ?? [];

  return (
    <figure className="diagram-frame interactive-figure rate-explorer" ref={replayEarlyEdits}>
      <div className="diagram-frame__body explorer-stack">
        <div className="elevation-presets" role="group" aria-label="Example rate bounds">
          {presets.map((item) => (
            <button aria-pressed={text === item.bounds} key={item.bounds} onClick={() => update(item.bounds)} type="button">
              <code>{item.bounds}</code> {item.note}
            </button>
          ))}
        </div>
        <div className="explorer-controls">
          <label htmlFor={`${id}-bounds`}>Rate bounds, one <code>lower upper</code> row per parameter</label>
          <input
            aria-describedby={`${id}-error`}
            aria-invalid={Boolean(error)}
            id={`${id}-bounds`}
            onChange={(event) => update(event.target.value)}
            spellCheck={false}
            value={text}
          />
          <p className="explorer-error" id={`${id}-error`} role="alert">{error}</p>
        </div>
        <div className="rate-explorer__result">
          {model ? (
            <>
              <RateBox model={model} onSelect={setSelected} selected={selected} />
              <div className="explorer-readout" aria-live="polite">
                <p><strong>{`${model.vertices.length} ${model.vertices.length === 1 ? "vertex" : "vertices"}`}</strong><span>{`, so every cell stores ${model.vertices.length} ${model.vertices.length === 1 ? "row" : "rows"} of coefficients.`}</span>{fixed.length ? <span> Equal bounds contribute one value: <span className="rate-explorer__symbol">{fixed.join(", ")}</span>.</span> : null}</p>
                <ol className="vertex-list">
                  {model.vertices.map((vertex, index) => (
                    <li key={index}>
                      <button aria-pressed={index === selected} onClick={() => setSelected(index)} type="button">
                        <code>{`row ${index + 1}: (${vertex.map((rate) => formatNumber(rate)).join(", ")})`}</code>
                      </button>
                    </li>
                  ))}
                </ol>
                <p><span>{`Row ${selected + 1} stores the coefficients of `}</span><span className="rate-explorer__formula">{`${rateRowFormula(model.vertices[selected])}.`}</span></p>
              </div>
            </>
          ) : <p>The vertices appear here once the bounds are complete.</p>}
        </div>
      </div>
      <figcaption>The derivative along a trajectory is linear in the rates. An inequality that is affine in it holds for every rate in the box exactly when it holds at every vertex, so one stored row per vertex is enough. Click a vertex or a row to see what the row stores. The last rate changes fastest from row to row.</figcaption>
    </figure>
  );
}
