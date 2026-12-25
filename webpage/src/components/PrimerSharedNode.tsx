import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import PrimerFigure from "./PrimerFigure.tsx";
import SettledStatus from "./SettledStatus.tsx";
import { sampleBernstein, type PlotRange } from "../lib/bernstein.ts";
import {
  clientYToValue, extendAtEdge, formatNumber, formatTicks, hasModifier, niceTicks, roundToStep, sliderKeyValue, sliderStep, stableRange,
} from "../lib/bernstein-plot.ts";
import { joinCells } from "../lib/primer-spline.ts";
import { useSvgCanvas } from "../lib/use-svg-canvas.ts";

/** P_safe of the running example, written with degree two on both cells. */
const start = [0.7, 0.75, 0.8, 0.575, 0.35];
const names = ["y₀", "y₁", "y₂", "y₃", "y₄"];
const tones = ["first", "first", "result", "second", "second"];
const margin = { left: 44, right: 22, top: 26, bottom: 52 };

/**
 * Two quadratic cells with one shared coefficient. BernsteinPlot spaces its points evenly on one
 * cell, so a movable knot needs this drawing. Styles and mapping helpers come from BernsteinPlot.
 */
export default function PrimerSharedNode() {
  const [row, setRow] = useState(start);
  const [knot, setKnot] = useState(0.5);
  const [smooth, setSmooth] = useState(false);
  const [svgRef, { width, height }] = useSvgCanvas({ width: 640, height: 300 });
  const [heldRange, setHeldRange] = useState<PlotRange | null>(null);
  const [dragging, setDragging] = useState(false);
  const grabOffset = useRef(0);

  const model = joinCells(row, knot, smooth);
  let range = heldRange;
  if (!dragging || !range) {
    range = stableRange(heldRange, [0, ...model.values]);
    if (range !== heldRange) setHeldRange(range);
  }
  const visible = range;
  const step = sliderStep(visible);
  const ticks = niceTicks(visible.min, visible.max);
  const tickLabels = formatTicks(ticks);
  const right = width - margin.right;
  const bottom = height - margin.bottom;
  const xMap = (x: number) => margin.left + x * (right - margin.left);
  const yMap = (y: number) => margin.top + (visible.max - y) / (visible.max - visible.min) * (bottom - margin.top);
  const place = (points: { x: number; y: number }[]) => points
    .map(({ x, y }) => `${xMap(x).toFixed(2)},${yMap(y).toFixed(2)}`).join(" ");
  const curve = (cell: number) => place(sampleBernstein(model.cells[cell], 41)
    .map(({ x, y }) => ({ x: cell === 0 ? knot * x : knot + (1 - knot) * x, y })));
  const move = (index: number, value: number) => setRow((old) => old.map((entry, k) => (k === index ? value : entry)));

  const reset = () => {
    setRow(start);
    setKnot(0.5);
    setSmooth(false);
    setHeldRange(null);
  };

  const handlers = (index: number) => ({
    onKeyDown: (event: KeyboardEvent<SVGGElement>) => {
      if (hasModifier(event)) return;
      const next = sliderKeyValue(event.key, model.values[index], { ...visible, step });
      if (next === null) return;
      event.preventDefault();
      move(index, next);
    },
    onPointerDown: (event: PointerEvent<SVGGElement>) => {
      if (!event.isPrimary || event.button !== 0) return;
      const bounds = event.currentTarget.ownerSVGElement!.getBoundingClientRect();
      grabOffset.current = event.clientY - bounds.top - yMap(model.values[index]) * bounds.height / height;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
    },
    onPointerMove: (event: PointerEvent<SVGGElement>) => {
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
      const bounds = event.currentTarget.ownerSVGElement!.getBoundingClientRect();
      move(index, roundToStep(clientYToValue(event.clientY - grabOffset.current, bounds, { height, margin }, visible), step));
    },
    onLostPointerCapture: () => {
      setDragging(false);
      setHeldRange(extendAtEdge(visible, model.values[index]));
    },
  });

  return (
    <PrimerFigure
      caption="Two quadratic pieces have six coefficients. At the starting values y₂ = 0.8 is the last coefficient of cell 1 and the first of cell 2, so five free numbers remain. The slopes 0.2 and −0.9 differ, which shows as a corner. Matching the slopes as well leaves four free numbers."
      task="Drag the diamond y₂ and see both pieces follow, then move the knot and switch between C⁰ and C¹."
    >
      <div aria-label="Smoothness at the knot, and reset" className="primer-buttons" role="group">
        <button aria-pressed={!smooth} onClick={() => setSmooth(false)} type="button">C⁰: values match</button>
        <button aria-pressed={smooth} onClick={() => setSmooth(true)} type="button">C¹: values and slopes match</button>
        <button onClick={reset} type="button">Reset</button>
      </div>
      <label className="primer-slider">
        <span>Knot at ρ = <strong>{formatNumber(knot, 3)}</strong></span>
        <input max={0.8} min={0.2} onChange={(event) => setKnot(Number(event.target.value))} step={0.01} type="range" value={knot} />
      </label>
      <div className="plot-block bernstein-plot">
        <svg
          aria-label="Function P on two cells with five coefficients"
          className="bernstein-plot__canvas primer-shared__canvas"
          ref={svgRef}
          role="group"
          viewBox={`0 0 ${width} ${height}`}
        >
          <g aria-hidden="true">
            {ticks.map((tick, index) => (
              <g key={index}>
                <line className={tick === 0 ? "plot-zero" : "plot-grid"} x1={margin.left} x2={right} y1={yMap(tick)} y2={yMap(tick)} />
                <text className="plot-axis-label" textAnchor="end" x={margin.left - 8} y={yMap(tick) + 4}>{tickLabels[index]}</text>
              </g>
            ))}
            <line className="primer-shared__knot" x1={xMap(knot)} x2={xMap(knot)} y1={margin.top - 10} y2={bottom + 12} />
            {[0, knot, 1].map((x, index) => (
              <text className="plot-axis-label" key={index} textAnchor="middle" x={xMap(x)} y={bottom + 26}>{formatNumber(x, 3)}</text>
            ))}
            <text className="plot-axis-label" textAnchor="middle" x={xMap(knot / 2)} y={bottom + 44}>cell 1</text>
            <text className="plot-axis-label" textAnchor="middle" x={xMap((1 + knot) / 2)} y={bottom + 44}>cell 2</text>
            <text className="plot-axis-title" textAnchor="middle" x={right} y={bottom + 44}>ρ</text>
            <polyline className="plot-polygon plot-tone--result" points={place(model.values.map((y, index) => ({ x: model.positions[index], y })))} strokeDasharray="3 4" />
            <polyline className="plot-line plot-tone--first" points={curve(0)} />
            <polyline className="plot-line plot-tone--second" points={curve(1)} strokeDasharray="9 5" />
          </g>
          {model.values.map((value, index) => {
            const x = xMap(model.positions[index]);
            const y = yMap(value);
            const shared = index === 2;
            const fixed = shared && smooth;
            return (
              <g className={`plot-tone--${tones[index]}`} key={index}>
                <g
                  {...(fixed ? {} : {
                    "aria-label": `${names[index]}, ${shared ? "shared by both cells" : `cell ${index < 2 ? 1 : 2}`}`,
                    "aria-orientation": "vertical" as const,
                    "aria-valuemax": Number(visible.max.toPrecision(6)),
                    "aria-valuemin": Number(visible.min.toPrecision(6)),
                    "aria-valuenow": value,
                    "aria-valuetext": formatNumber(value),
                    className: "plot-handle plot-handle--vertical",
                    "data-drag": true,
                    role: "slider",
                    tabIndex: 0,
                    ...handlers(index),
                  })}
                >
                  {fixed ? null : <circle className="plot-handle__hit" cx={x} cy={y} r="16" />}
                  {shared
                    ? <rect className={`plot-glyph${fixed ? " plot-glyph--filled" : ""}`} height="12" transform={`rotate(45 ${x} ${y})`} width="12" x={x - 6} y={y - 6} />
                    : <rect className="plot-glyph" height="9" width="9" x={x - 4.5} y={y - 4.5} />}
                </g>
                <text aria-hidden="true" className="plot-value" textAnchor={(["start", "middle", "middle", "middle", "end"] as const)[index]} x={x} y={y - 13}>{names[index]}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="elevation-readout">
        <dl>
          <div><dt>Free numbers</dt><dd>{model.free}</dd><dd>{`6 coefficients, ${smooth ? "2 equations" : "1 equation"}`}</dd></div>
          <div><dt>Shared value y₂</dt><dd>{formatNumber(model.values[2], 4)}</dd><dd>{smooth ? "set by y₁, y₃, and the knot" : "free to choose"}</dd></div>
          <div><dt>Slopes at the knot</dt><dd>{`${formatNumber(model.slopes[0], 3)} | ${formatNumber(model.slopes[1], 3)}`}</dd><dd>left | right</dd></div>
        </dl>
        <SettledStatus text={`${model.free} free numbers. Shared value y₂ is ${formatNumber(model.values[2], 4)}. Slopes at the knot are ${formatNumber(model.slopes[0], 3)} on the left and ${formatNumber(model.slopes[1], 3)} on the right.`} />
      </div>
    </PrimerFigure>
  );
}
