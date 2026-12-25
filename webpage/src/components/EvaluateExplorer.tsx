import {
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";

import BernsteinPlot from "./BernsteinPlot.tsx";
import SettledStatus from "./SettledStatus.tsx";
import {
  bernsteinBasisWeights,
  clientXToUnit,
  evaluateBernstein,
  evaluateTensorBernstein,
  sampleBernstein,
} from "../lib/bernstein.ts";
import { clientYToValue, formatNumber, hasModifier, roundToStep } from "../lib/bernstein-plot.ts";
import { useSvgCanvas } from "../lib/use-svg-canvas.ts";
import {
  clampPitch,
  fitProjection,
  mapProjection,
  projectPoint,
  resetRotation,
  type Point3,
} from "../lib/grid-partition.ts";

type Dimension = 1 | 2;

const cubicCoefficients = [1, 2, 1, 2];
const quadraticCoefficients = [1, 0.4, 1.8, 2, 2.4, 3.3, 0, 2.4, 3.8];
const quadraticDegree = 2;
const tensorMargin = { left: 44, right: 16, top: 14, bottom: 44 };
const initialViewSize = { width: 400, height: 288 };
const surfaceValueRange = { min: 0, max: 4 };
const surfaceRotation = resetRotation();
const surfaceAxes = [
  { label: "ρ₁", from: [0, 0, 0] as Point3, to: [1.12, 0, 0] as Point3 },
  { label: "ρ₂", from: [0, 0, 0] as Point3, to: [0, 0, 1.12] as Point3 },
  { label: "A", from: [0, 0, 0] as Point3, to: [0, 1.12, 0] as Point3 },
];
const normalizeSurfaceValue = (value: number) => (
  (value - surfaceValueRange.min) / (surfaceValueRange.max - surfaceValueRange.min)
);
const tensorSamples = Array.from({ length: 144 }, (_, index) => {
  const column = index % 12;
  const row = Math.floor(index / 12);
  const rho1 = (column + 0.5) / 12;
  const rho2 = (row + 0.5) / 12;
  return {
    column,
    row,
    value: evaluateTensorBernstein(quadraticCoefficients, quadraticDegree, [rho1, rho2]),
  };
});
const surfaceMesh = Array.from({ length: 100 }, (_, index) => {
  const column = index % 10;
  const row = Math.floor(index / 10);
  const rho1a = column / 10;
  const rho1b = (column + 1) / 10;
  const rho2a = row / 10;
  const rho2b = (row + 1) / 10;
  const corners = [
    [rho1a, rho2a],
    [rho1b, rho2a],
    [rho1b, rho2b],
    [rho1a, rho2b],
  ] as const;
  const values = corners.map(([rho1, rho2]) => (
    evaluateTensorBernstein(quadraticCoefficients, quadraticDegree, [rho1, rho2])
  ));
  return {
    column,
    row,
    average: values.reduce((sum, item) => sum + item, 0) / values.length,
    points: corners.map(([rho1, rho2], cornerIndex) => (
      [rho1, normalizeSurfaceValue(values[cornerIndex]), rho2] as Point3
    )),
  };
});
const surfaceFitPoints: Point3[] = [
  [0, 0, 0], [1, 0, 0], [0, 0, 1], [1, 0, 1],
  ...surfaceAxes.flatMap((axis) => [axis.from, axis.to]),
  ...surfaceMesh.flatMap((cell) => cell.points),
];
/** Result color mixed into the background, for the rules that also serve browsers without color-mix. */
const resultTint = (percent: number) => ({
  "--tint": `color-mix(in srgb, var(--diagram-result) ${percent}%, var(--sl-color-bg))`,
  "--tint-share": percent / 100,
}) as CSSProperties;
const pointsAttribute = (points: readonly { x: number; y: number }[]) => (
  points.map(({ x, y }) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ")
);

function OneDimensionalEvaluation() {
  const [rho, setRho] = useState(0.5);
  const [coefficients, setCoefficients] = useState(cubicCoefficients);
  const [resets, setResets] = useState(0);
  const weights = bernsteinBasisWeights(coefficients.length - 1, rho);
  const value = evaluateBernstein(coefficients, rho);
  const result = `A(${formatNumber(rho, 3)}) = ${formatNumber(value, 5)}`;
  const edited = coefficients.some((entry, index) => entry !== cubicCoefficients[index]);

  return (
    <section aria-label="One-dimensional evaluation case">
      <div className="evaluate-expression">
        <strong>{edited ? "A(ρ) with edited coefficients" : "A(ρ) = 1 + 3ρ − 6ρ² + 4ρ³"}</strong>
        <output aria-live="off">{result}</output>
        <SettledStatus text={result} />
      </div>
      <p className="input-help">
        Drag across the plot to choose ρ. Drag a square up or down to change that coefficient. With the keyboard, Tab selects the point or a square and the arrow keys move it.
      </p>
      <BernsteinPlot
        ariaLabel="Cubic A of rho with a movable evaluation point and four draggable coefficients"
        controls={[{
          label: "Coefficients C[i] at i/3",
          coefficients,
          tone: "second",
          symbol: "C",
          hull: true,
          showValues: true,
          onChange: (index, next) => setCoefficients((current) => (
            current.map((old, label) => (label === index ? next : old))
          )),
        }]}
        key={resets}
        marker={{ x: rho, y: value }}
        onMarkerChange={setRho}
        series={[{ label: "A(ρ)", points: sampleBernstein(coefficients), tone: "first" }]}
      />
      <div className="table-scroll"><table className="evaluate-weights">
        <caption>{`Value at ρ = ${formatNumber(rho, 3)} as a weighted average`}</caption>
        <thead>
          <tr><th scope="col">i</th><th scope="col">Weight Bᵢ(ρ)</th><th scope="col">C[i]</th><th scope="col">Weight × C[i]</th></tr>
        </thead>
        <tbody>
          {weights.map((weight, index) => (
            <tr key={index}>
              <th scope="row">{index}</th>
              <td>{formatNumber(weight, 4)}</td>
              <td>{formatNumber(coefficients[index], 4)}</td>
              <td>{formatNumber(weight * coefficients[index], 4)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr><th scope="row">Sum</th><td>1</td><td /><td>{formatNumber(value, 5)}</td></tr>
        </tfoot>
      </table></div>
      <button
        className="evaluate-reset"
        onClick={() => {
          setRho(0.5);
          setCoefficients(cubicCoefficients);
          setResets((count) => count + 1);
        }}
        type="button"
      >
        Reset
      </button>
    </section>
  );
}

function TwoDimensionalEvaluation() {
  const [rho1, setRho1] = useState(0.35);
  const [rho2, setRho2] = useState(0.65);
  const [yaw, setYaw] = useState(surfaceRotation.yaw);
  const [pitch, setPitch] = useState(surfaceRotation.pitch);
  const [planeRef, plane] = useSvgCanvas(initialViewSize);
  const [surfaceRef, surface] = useSvgCanvas(initialViewSize);
  const pointerStart = useRef<[number, number]>([0, 0]);
  const drag = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const value = evaluateTensorBernstein(
    quadraticCoefficients,
    quadraticDegree,
    [rho1, rho2],
  );
  const result = `A(${rho1.toFixed(2)}, ${rho2.toFixed(2)}) = ${value.toFixed(4)}`;
  const innerWidth = plane.width - tensorMargin.left - tensorMargin.right;
  const innerHeight = plane.height - tensorMargin.top - tensorMargin.bottom;
  const markerX = tensorMargin.left + rho1 * innerWidth;
  const markerY = tensorMargin.top + (1 - rho2) * innerHeight;
  const surfaceProjection = useMemo(() => {
    const projectedFitPoints = surfaceFitPoints.map((point) => projectPoint(point, yaw, pitch));
    const fit = fitProjection(projectedFitPoints, surface, 22, 9);
    const project = (point: Point3) => mapProjection(projectPoint(point, yaw, pitch), fit);
    const cells = surfaceMesh.map((cell) => {
      const points = cell.points.map(project);
      return {
        ...cell,
        points,
        depth: points.reduce((sum, point) => sum + point.depth, 0) / points.length,
      };
    }).sort((left, right) => left.depth - right.depth);
    return {
      axes: surfaceAxes.map((axis) => ({
        ...axis,
        from: project(axis.from),
        to: project(axis.to),
      })),
      base: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]].map((point) => (
        project(point as Point3)
      )),
      cells,
      marker: project([rho1, normalizeSurfaceValue(value), rho2]),
      markerBase: project([rho1, 0, rho2]),
    };
  }, [pitch, rho1, rho2, surface, value, yaw]);

  const selectFromPointer = (event: PointerEvent<SVGSVGElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const geometry = { ...plane, margin: tensorMargin };
    // The step of the two sliders, so that the printed point is the evaluated point.
    setRho1(roundToStep(clientXToUnit(event.clientX, bounds, geometry), 0.01));
    setRho2(roundToStep(clientYToValue(event.clientY, bounds, geometry, { min: 0, max: 1 }), 0.01));
  };

  const rotateSurface = (event: PointerEvent<SVGSVGElement>) => {
    if (event.type === "pointerdown") {
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
      return;
    }
    if (!drag.current || drag.current.pointerId !== event.pointerId) return;
    if (event.type === "pointermove") {
      const dx = event.clientX - drag.current.x;
      const dy = event.clientY - drag.current.y;
      drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
      setYaw((current) => current + dx * 0.6);
      setPitch((current) => clampPitch(current + dy * 0.6));
      return;
    }
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const rotateSurfaceFromKeyboard = (event: KeyboardEvent<SVGSVGElement>) => {
    if (hasModifier(event)) return;
    const step = 8;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      setYaw((current) => current + (event.key === "ArrowRight" ? step : -step));
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      setPitch((current) => clampPitch(current + (event.key === "ArrowUp" ? -step : step)));
    } else if (event.key === "Home") {
      event.preventDefault();
      setYaw(surfaceRotation.yaw);
      setPitch(surfaceRotation.pitch);
    }
  };

  return (
    <section aria-label="Two-dimensional evaluation case">
      <div className="evaluate-expression">
        <strong>A(ρ₁,ρ₂) = 1 + 2ρ₁ − 1.2ρ₂ − 3ρ₁² + 2ρ₂² + 4ρ₁ρ₂ + 2ρ₁²ρ₂ − 3ρ₁ρ₂²</strong>
        <span>Tensor Bernstein degree: 2 · 3 × 3 coefficients</span>
        <output aria-live="off">{result}</output>
        <SettledStatus text={result} />
      </div>
      <div className="evaluate-two-dimensional">
        <div className="evaluate-view">
          <p className="evaluate-view__label">Parameter plane</p>
          <div className="evaluate-surface evaluate-surface--plane">
            <svg
              aria-label="Bivariate A over rho one and rho two with a movable evaluation marker"
              onPointerCancel={(event) => {
                // A vertical swipe scrolls the page, so undo the tap that started it.
                if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
                setRho1(pointerStart.current[0]);
                setRho2(pointerStart.current[1]);
              }}
              onPointerDown={(event) => {
                if (!event.isPrimary || event.button !== 0) return;
                pointerStart.current = [rho1, rho2];
                event.currentTarget.setPointerCapture(event.pointerId);
                selectFromPointer(event);
              }}
              onPointerMove={(event) => {
                if (event.currentTarget.hasPointerCapture(event.pointerId)) selectFromPointer(event);
              }}
              ref={planeRef}
              role="img"
              viewBox={`0 0 ${plane.width} ${plane.height}`}
            >
              {tensorSamples.map((sample) => (
                <rect
                  className="evaluate-surface__cell"
                  height={innerHeight / 12 + 0.4}
                  key={`${sample.row}-${sample.column}`}
                  style={resultTint(18 + (sample.value - 1) / 4 * 62)}
                  width={innerWidth / 12 + 0.4}
                  x={tensorMargin.left + sample.column * innerWidth / 12}
                  y={tensorMargin.top + (11 - sample.row) * innerHeight / 12}
                />
              ))}
              <rect className="evaluate-surface__frame" height={innerHeight} width={innerWidth} x={tensorMargin.left} y={tensorMargin.top} />
              <line className="evaluate-surface__guide" x1={markerX} x2={markerX} y1={tensorMargin.top} y2={tensorMargin.top + innerHeight} />
              <line className="evaluate-surface__guide" x1={tensorMargin.left} x2={tensorMargin.left + innerWidth} y1={markerY} y2={markerY} />
              <circle className="evaluate-surface__grip" data-drag cx={markerX} cy={markerY} r="22" />
              <circle className="evaluate-surface__marker" cx={markerX} cy={markerY} r="7" />
              {[0, 0.5, 1].map((tick) => (
                <g key={tick}>
                  <text className="plot-axis-label" textAnchor="middle" x={tensorMargin.left + tick * innerWidth} y={tensorMargin.top + innerHeight + 17}>{tick}</text>
                  <text className="plot-axis-label" textAnchor="end" x={tensorMargin.left - 7} y={tensorMargin.top + (1 - tick) * innerHeight + 5}>{tick}</text>
                </g>
              ))}
              <text className="plot-axis-title" textAnchor="middle" x={tensorMargin.left + innerWidth / 2} y={plane.height - 7}>ρ₁</text>
              <text className="plot-axis-title" textAnchor="middle" x={10} y={tensorMargin.top + innerHeight / 4 + 5}>ρ₂</text>
            </svg>
          </div>
          <p className="evaluate-surface-3d__hint">Drag or tap · Stronger color means larger A</p>
        </div>
        <div className="evaluate-view">
          <div className="evaluate-view__heading">
            <p className="evaluate-view__label">Function surface</p>
            <button onClick={() => {
              setYaw(surfaceRotation.yaw);
              setPitch(surfaceRotation.pitch);
            }} type="button">Reset view</button>
          </div>
          <div className="evaluate-surface evaluate-surface--three-dimensional">
            <svg
              aria-label="Rotatable three-dimensional degree-two surface of A with the selected parameter point mapped to its function value"
              onKeyDown={rotateSurfaceFromKeyboard}
              onPointerCancel={rotateSurface}
              onPointerDown={rotateSurface}
              onPointerMove={rotateSurface}
              onPointerUp={rotateSurface}
              ref={surfaceRef}
              role="group"
              tabIndex={0}
              viewBox={`0 0 ${surface.width} ${surface.height}`}
            >
              <polygon
                className="evaluate-surface-3d__base"
                points={pointsAttribute(surfaceProjection.base)}
              />
              {surfaceProjection.cells.map((cell) => (
                <polygon
                  className="evaluate-surface-3d__cell"
                  key={`${cell.row}-${cell.column}`}
                  points={pointsAttribute(cell.points)}
                  style={resultTint(25 + normalizeSurfaceValue(cell.average) * 58)}
                />
              ))}
              <g className="evaluate-surface-3d__axes">
                {surfaceProjection.axes.map((axis) => (
                  <g key={axis.label}>
                    <line x1={axis.from.x} x2={axis.to.x} y1={axis.from.y} y2={axis.to.y} />
                    <text
                      dx={axis.to.x >= axis.from.x ? 7 : -7}
                      dy={axis.to.y >= axis.from.y ? 13 : -7}
                      textAnchor={axis.to.x >= axis.from.x ? "start" : "end"}
                      x={axis.to.x}
                      y={axis.to.y}
                    >
                      {axis.label}
                    </text>
                  </g>
                ))}
              </g>
              <line
                className="evaluate-surface-3d__selected-guide"
                x1={surfaceProjection.markerBase.x}
                x2={surfaceProjection.marker.x}
                y1={surfaceProjection.markerBase.y}
                y2={surfaceProjection.marker.y}
              />
              <circle className="evaluate-surface__marker" cx={surfaceProjection.marker.x} cy={surfaceProjection.marker.y} r="8" />
            </svg>
          </div>
          <p className="evaluate-surface-3d__hint">Drag to rotate · Arrow keys rotate · Home resets</p>
        </div>
        <div className="evaluate-coordinate-controls">
          <label>
            <span>{`ρ₁ = ${rho1.toFixed(2)}`}</span>
            <input aria-label="rho one" max="1" min="0" onChange={(event) => setRho1(Number(event.target.value))} step="0.01" type="range" value={rho1} />
          </label>
          <label>
            <span>{`ρ₂ = ${rho2.toFixed(2)}`}</span>
            <input aria-label="rho two" max="1" min="0" onChange={(event) => setRho2(Number(event.target.value))} step="0.01" type="range" value={rho2} />
          </label>
        </div>
      </div>
    </section>
  );
}

/** Compare one- and two-parameter evaluation using accessible React tabs. */
export default function EvaluateExplorer() {
  const [dimension, setDimension] = useState<Dimension>(1);
  const dimensions: Dimension[] = [1, 2];
  const selectDimension = (next: Dimension) => {
    setDimension(next);
    requestAnimationFrame(() => document.getElementById(`evaluate-${next}d-tab`)?.focus());
  };

  return (
    <figure className="diagram-frame interactive-figure">
      <div className="diagram-frame__body evaluate-explorer">
        <div aria-label="Evaluation example dimension" className="grid-partition-tabs evaluate-tabs" role="tablist">
          {dimensions.map((item) => (
            <button
              aria-controls={`evaluate-${item}d-panel`}
              aria-selected={dimension === item}
              id={`evaluate-${item}d-tab`}
              key={item}
              onClick={() => setDimension(item)}
              onKeyDown={(event) => {
                if (hasModifier(event)) return;
                const current = dimensions.indexOf(item);
                if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                  event.preventDefault();
                  selectDimension(dimensions[(current + (event.key === "ArrowRight" ? 1 : -1) + dimensions.length) % dimensions.length]);
                } else if (event.key === "Home" || event.key === "End") {
                  event.preventDefault();
                  selectDimension(event.key === "Home" ? dimensions[0] : dimensions[dimensions.length - 1]);
                }
              }}
              role="tab"
              tabIndex={dimension === item ? 0 : -1}
              type="button"
            >
              {item}D
            </button>
          ))}
        </div>
        <div aria-labelledby={`evaluate-${dimension}d-tab`} id={`evaluate-${dimension}d-panel`} role="tabpanel">
          {dimension === 1 ? <OneDimensionalEvaluation /> : <TwoDimensionalEvaluation />}
        </div>
      </div>
      <figcaption>
        A value of A is a weighted average of its Bernstein coefficients. The 1D view lists the weights at the chosen ρ. The end squares lie on the curve, and the inner squares pull the curve toward them.
      </figcaption>
    </figure>
  );
}
