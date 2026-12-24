import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import type { PlotPoint, PlotRange } from "../lib/bernstein.ts";
import { bernsteinPlotGeometry, clientXToUnit } from "../lib/bernstein.ts";
import {
  clientYToValue,
  controlPoints,
  convexHull,
  extendAtEdge,
  formatNumber,
  formatTicks,
  hasModifier,
  niceTicks,
  roundToStep,
  sliderKeyValue,
  sliderStep,
  spreadLabels,
  stableRange,
} from "../lib/bernstein-plot.ts";
import { useSvgCanvas } from "../lib/use-svg-canvas.ts";

type Tone = "first" | "second" | "result";

export interface PlotSeries {
  label: string;
  points: PlotPoint[];
  tone: Tone;
  /** Text at the right end of the curve. Defaults to the part of `label` before " · ". */
  shortLabel?: string;
}

export interface PlotControls {
  /** Legend text. */
  label: string;
  coefficients: readonly number[];
  tone: Tone;
  /** Name of the row in slider labels, as in "C[1]". */
  symbol?: string;
  filled?: boolean;
  hull?: boolean;
  /** Print each coefficient beside its point. Suits rows of up to about five entries. */
  showValues?: boolean;
  /** Makes the points draggable. Receives the label and the new coefficient. */
  onChange?: (index: number, value: number) => void;
}

interface Props {
  ariaLabel: string;
  series: PlotSeries[];
  controls?: PlotControls[];
  marker?: PlotPoint;
  /** Makes the marker movable along x in [0, 1]. */
  onMarkerChange?: (x: number) => void;
  /** Accessible name of the movable marker. */
  markerLabel?: string;
  xLabel?: string;
  /** Values that must stay visible, such as [0] for a sign test. */
  includeY?: readonly number[];
}

const dashes: Record<Tone, string | undefined> = { first: undefined, second: "9 5", result: "13 4 2 4" };
const controlDash = "3 4";

/** One marker shape per tone: circle, square, diamond. */
function Glyph({ x, y, tone, filled = false }: PlotPoint & { tone: Tone; filled?: boolean }) {
  const className = `plot-glyph${filled ? " plot-glyph--filled" : ""}`;
  if (tone === "first") return <circle className={className} cx={x} cy={y} r="5" />;
  return (
    <rect
      className={className}
      height="9"
      transform={tone === "result" ? `rotate(45 ${x} ${y})` : undefined}
      width="9"
      x={x - 4.5}
      y={y - 4.5}
    />
  );
}

/** Plot sampled curves on [0, 1] with optional control points and a movable marker. */
export default function BernsteinPlot({
  ariaLabel, series, controls = [], marker, onMarkerChange, xLabel = "ρ", markerLabel = `Evaluation point ${xLabel}`, includeY = [],
}: Props) {
  const clipId = useId();
  const [svgRef, { width, height }] = useSvgCanvas(bernsteinPlotGeometry);
  const [heldRange, setHeldRange] = useState<PlotRange | null>(null);
  const [dragging, setDragging] = useState(false);
  const grabOffset = useRef(0);
  const markerStart = useRef(0);
  const markerHandle = useRef<SVGGElement>(null);

  let range = heldRange;
  if (!dragging || !range) {
    try {
      range = stableRange(heldRange, [
        ...series.flatMap((item) => item.points.map((point) => point.y)),
        ...controls.flatMap((row) => row.coefficients),
        ...includeY,
      ]);
    } catch {
      return <p className="plot-block plot-error" role="alert">These values are too large to plot.</p>;
    }
    if (range !== heldRange) setHeldRange(range);
  }
  const visible = range;

  const ticks = niceTicks(visible.min, visible.max);
  const tickLabels = formatTicks(ticks);
  const endLabels = series.map((item) => item.shortLabel ?? item.label.split(" · ")[0]);
  const longest = (texts: string[]) => Math.max(...texts.map((text) => text.length));
  const margin = {
    left: 16 + 7 * longest(tickLabels),
    right: 18 + 8 * longest(endLabels),
    top: 16,
    bottom: 53,
  };
  const bottom = height - margin.bottom;
  // The axis sits a little below the lowest value so that point labels fit above it.
  const axisY = bottom + 9;
  const right = width - margin.right;
  const xMap = (x: number) => margin.left + x * (right - margin.left);
  const yMap = (y: number) => margin.top
    + (visible.max - y) / (visible.max - visible.min) * (bottom - margin.top);
  const toPixels = (points: readonly PlotPoint[]) => points.map(({ x, y }) => ({ x: xMap(x), y: yMap(y) }));
  const pointList = (points: readonly PlotPoint[]) => points
    .map(({ x, y }) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
  const endHeights = series.map((item) => yMap(item.points[item.points.length - 1].y));
  const labelHeights = spreadLabels(endHeights, 16, margin.top + 4, bottom - 4);
  const step = sliderStep(visible);
  const limits = { ...visible, step };
  const interactive = Boolean(onMarkerChange) || controls.some((row) => row.onChange);

  const moveMarker = (event: PointerEvent<SVGSVGElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    onMarkerChange?.(roundToStep(clientXToUnit(event.clientX, bounds, { width, margin }), 0.005));
  };
  const markerKey = (event: KeyboardEvent<SVGGElement>) => {
    if (hasModifier(event)) return;
    const next = sliderKeyValue(event.key, marker?.x ?? 0, { min: 0, max: 1, step: 0.01 });
    if (next === null) return;
    event.preventDefault();
    onMarkerChange?.(Math.max(0, Math.min(1, next)));
  };

  const controlHandlers = (row: PlotControls, index: number) => ({
    onKeyDown: (event: KeyboardEvent<SVGGElement>) => {
      if (hasModifier(event)) return;
      const next = sliderKeyValue(event.key, row.coefficients[index], limits);
      if (next === null) return;
      event.preventDefault();
      if (Number.isFinite(next)) row.onChange?.(index, next);
    },
    onPointerDown: (event: PointerEvent<SVGGElement>) => {
      event.stopPropagation();
      if (!event.isPrimary || event.button !== 0) return;
      const bounds = event.currentTarget.ownerSVGElement!.getBoundingClientRect();
      const y = bounds.top + yMap(row.coefficients[index]) * bounds.height / height;
      grabOffset.current = event.clientY - y;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
    },
    onPointerMove: (event: PointerEvent<SVGGElement>) => {
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
      const bounds = event.currentTarget.ownerSVGElement!.getBoundingClientRect();
      const value = clientYToValue(event.clientY - grabOffset.current, bounds, { height, margin }, visible);
      const rounded = roundToStep(value, step);
      if (rounded !== row.coefficients[index]) row.onChange?.(index, rounded);
    },
    onLostPointerCapture: () => {
      setDragging(false);
      setHeldRange(extendAtEdge(visible, row.coefficients[index]));
    },
  });

  return (
    <div className="plot-block bernstein-plot">
      <div className="plot-legend" aria-label="Plot legend">
        {series.map((item) => (
          <span className="plot-legend__item" key={item.label}>
            <svg aria-hidden="true" className={`plot-legend__sample plot-tone--${item.tone}`} viewBox="0 0 34 12">
              <line className="plot-line" strokeDasharray={dashes[item.tone]} x1="2" x2="32" y1="6" y2="6" />
            </svg>
            {item.label}
          </span>
        ))}
        {controls.map((row) => (
          <span className="plot-legend__item" key={row.label}>
            <svg aria-hidden="true" className={`plot-legend__sample plot-tone--${row.tone}`} viewBox="0 0 34 12">
              <line className="plot-polygon" strokeDasharray={controlDash} x1="2" x2="32" y1="6" y2="6" />
              <Glyph filled={row.filled} tone={row.tone} x={17} y={6} />
            </svg>
            {row.label}
          </span>
        ))}
        {controls.filter((row) => row.hull).map((row) => (
          <span className="plot-legend__item" key={`${row.label} hull`}>
            <svg aria-hidden="true" className={`plot-legend__sample plot-tone--${row.tone}`} viewBox="0 0 34 12">
              <rect className="plot-hull" height="12" width="34" />
            </svg>
            Convex hull of the points
          </span>
        ))}
      </div>
      <svg
        aria-label={ariaLabel}
        className={onMarkerChange ? "bernstein-plot__canvas bernstein-plot__canvas--movable" : "bernstein-plot__canvas"}
        onPointerCancel={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) onMarkerChange?.(markerStart.current);
        }}
        onPointerDown={(event) => {
          if (!onMarkerChange || !marker || !event.isPrimary || event.button !== 0) return;
          markerStart.current = marker.x;
          event.currentTarget.setPointerCapture(event.pointerId);
          moveMarker(event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) moveMarker(event);
        }}
        onPointerUp={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) markerHandle.current?.focus({ preventScroll: true });
        }}
        ref={svgRef}
        role={interactive ? "group" : "img"}
        viewBox={`0 0 ${width} ${height}`}
      >
        <clipPath id={clipId}>
          <rect height={bottom - margin.top + 12} width={right - margin.left + 12} x={margin.left - 6} y={margin.top - 6} />
        </clipPath>
        <g aria-hidden="true">
          {ticks.map((tick, index) => (
            <g key={index}>
              <line className={tick === 0 ? "plot-zero" : "plot-grid"} x1={margin.left} x2={right} y1={yMap(tick)} y2={yMap(tick)} />
              <text className="plot-axis-label" textAnchor="end" x={margin.left - 8} y={yMap(tick) + 4}>{tickLabels[index]}</text>
            </g>
          ))}
          <line className="plot-axis" x1={margin.left} x2={right} y1={axisY} y2={axisY} />
          <line className="plot-axis" x1={margin.left} x2={margin.left} y1={margin.top} y2={axisY} />
          {[0, 0.5, 1].map((tick) => (
            <g key={tick}>
              <line className="plot-axis" x1={xMap(tick)} x2={xMap(tick)} y1={axisY} y2={axisY + 5} />
              <text className="plot-axis-label" textAnchor="middle" x={xMap(tick)} y={axisY + 19}>{tick}</text>
            </g>
          ))}
          <text className="plot-axis-title" textAnchor="middle" x={xMap(0.5)} y={height - 7}>{xLabel}</text>
          <g clipPath={`url(#${clipId})`}>
            {controls.map((row) => {
              const points = toPixels(controlPoints(row.coefficients));
              return (
                <g className={`plot-tone--${row.tone}`} key={row.label}>
                  {row.hull ? <polygon className="plot-hull" points={pointList(convexHull(points))} /> : null}
                  <polyline className="plot-polygon" points={pointList(points)} strokeDasharray={controlDash} />
                </g>
              );
            })}
            {series.map((item) => (
              <polyline
                className={`plot-line plot-tone--${item.tone}`}
                key={item.label}
                points={pointList(toPixels(item.points))}
                strokeDasharray={dashes[item.tone]}
              />
            ))}
          </g>
          {series.map((item, index) => (
            <g className={`plot-tone--${item.tone}`} key={item.label}>
              {controls.some((row) => row.tone === item.tone) ? null : <Glyph filled tone={item.tone} x={right} y={endHeights[index]} />}
              <text className="plot-curve-label" x={right + 12} y={labelHeights[index] + 4}>{endLabels[index]}</text>
            </g>
          ))}
        </g>
        {marker ? (
          <g
            className={onMarkerChange ? "plot-marker plot-handle" : "plot-marker"}
            onKeyDown={onMarkerChange ? markerKey : undefined}
            ref={markerHandle}
            {...(onMarkerChange ? {
              "aria-label": markerLabel,
              "aria-valuemax": 1,
              "aria-valuemin": 0,
              "aria-valuenow": marker.x,
              "aria-valuetext": `${xLabel} ${formatNumber(marker.x, 4)}, value ${formatNumber(marker.y, 5)}`,
              role: "slider",
              tabIndex: 0,
            } : {})}
          >
            <line x1={xMap(marker.x)} x2={xMap(marker.x)} y1={margin.top} y2={axisY} />
            {onMarkerChange ? <circle className="plot-handle__hit" cx={xMap(marker.x)} cy={yMap(marker.y)} r="16" /> : null}
            <circle className="plot-marker__dot" cx={xMap(marker.x)} cy={yMap(marker.y)} r="6" />
          </g>
        ) : null}
        {/* Draggable rows come last so another row never covers their handles. */}
        {[...controls].sort((a, b) => Number(Boolean(a.onChange)) - Number(Boolean(b.onChange))).map((row) => {
          const points = controlPoints(row.coefficients);
          return (
            <g className={`plot-tone--${row.tone}`} key={row.label}>
              {toPixels(points).map(({ x, y }, index) => {
                const value = row.coefficients[index];
                const neighbors = [points[index - 1], points[index + 1]].filter(Boolean);
                const above = value >= neighbors.reduce((sum, point) => sum + point.y / neighbors.length, 0);
                // End labels point into the plot: 1 at the left edge, -1 at the right edge.
                const inward = Number(index === 0) - Number(index > 0 && index === points.length - 1);
                return (
                  <g
                    key={index}
                    {...(row.onChange ? {
                      "aria-label": `${row.symbol ?? "C"}[${index}], control point at ${xLabel} = ${formatNumber(points[index].x, 3)}`,
                      "aria-orientation": "vertical" as const,
                      "aria-valuemax": Number(visible.max.toPrecision(6)),
                      "aria-valuemin": Number(visible.min.toPrecision(6)),
                      "aria-valuenow": value,
                      "aria-valuetext": formatNumber(value),
                      className: "plot-handle plot-handle--vertical",
                      "data-drag": true,
                      role: "slider",
                      tabIndex: 0,
                      ...controlHandlers(row, index),
                    } : { "aria-hidden": true })}
                  >
                    {row.onChange ? <circle className="plot-handle__hit" cx={x} cy={y} r="16" /> : null}
                    <Glyph filled={row.filled} tone={row.tone} x={x} y={y} />
                    {row.showValues ? (
                      <text className="plot-value" textAnchor={(["end", "middle", "start"] as const)[inward + 1]} x={x + 6 * inward} y={y + (above ? -10 : 19)}>
                        {formatNumber(value, 4)}
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
