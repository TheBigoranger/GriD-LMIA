import {
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import {
  KNOT_MAX,
  KNOT_MIN,
  clampPitch,
  enumerateCells,
  fitProjection,
  getCellBounds,
  mapProjection,
  projectPoint,
  resetRotation,
  rotationForKey,
  type Point3,
} from "../lib/grid-partition.ts";
import { hasModifier } from "../lib/bernstein-plot.ts";
import { replayEarlyEdits } from "../lib/early-edits.ts";
import { useSvgCanvas } from "../lib/use-svg-canvas.ts";
import { InlineMath } from "./RenderedMath.tsx";
import SettledStatus from "./SettledStatus.tsx";

type Dimension = 1 | 2 | 3;

const dimensions: Dimension[] = [1, 2, 3];
const defaults: Record<Dimension, number[]> = {
  1: [0.35],
  2: [0.4, 0.25],
  3: [0.3, 0.55, 0.75],
};

const axisLabels = ["ρ₁", "ρ₂", "ρ₃"];
const initialRotation = resetRotation();
const cubePadding = 22;
const selectionRadius = 7;
const cubeCorners: Point3[] = [
  [0, 0, 0], [0, 0, 1], [0, 1, 0], [0, 1, 1],
  [1, 0, 0], [1, 0, 1], [1, 1, 0], [1, 1, 1],
];

interface GridPartitionMathMarkup {
  cellPrefixes: Record<string, string>;
  gridPrefixes: string[];
  /** nodes[axis][j - 1] is node j of that axis. */
  nodes: string[][];
}

function formatNumber(value: number): string {
  return Number(value.toFixed(2)).toString();
}

function labelCell(cell: readonly number[]): string {
  return `(${cell.map((index) => index + 1).join(", ")})`;
}

function GridDefinition({
  knots,
  mathMarkup,
}: {
  knots: readonly number[];
  mathMarkup: GridPartitionMathMarkup;
}) {
  const label = knots
    .map((knot, axis) => `G ${axis + 1} equals set 0, ${formatNumber(knot)}, 1`)
    .join(", ");
  return (
    <span aria-label={label} className="structured-math structured-math--definitions" role="math">
      {knots.map((knot, axis) => (
        <span key={axis}>
          <InlineMath markup={mathMarkup.gridPrefixes[axis]} />
          <span>{`{0, ${formatNumber(knot)}, 1}`}</span>
        </span>
      ))}
    </span>
  );
}

function CellDefinition({
  cell,
  bounds,
  mathMarkup,
}: {
  cell: readonly number[];
  bounds: readonly (readonly [number, number])[];
  mathMarkup: GridPartitionMathMarkup;
}) {
  const intervals = bounds
    .map(([lower, upper]) => `[${formatNumber(lower)}, ${formatNumber(upper)}]`)
    .join(" times ");
  return (
    <span
      aria-label={`H sub ${labelCell(cell)} equals ${intervals}`}
      className="structured-math structured-math--definitions"
      role="math"
    >
      <span>
        <InlineMath markup={mathMarkup.cellPrefixes[cell.map((index) => index + 1).join(",")]} />
        {bounds.map(([lower, upper], axis) => (
          <span key={axis}>
            {`[${formatNumber(lower)}, ${formatNumber(upper)}]${axis < bounds.length - 1 ? " × " : ""}`}
          </span>
        ))}
      </span>
    </span>
  );
}

interface DrawingProps {
  knots: number[];
  mathMarkup: GridPartitionMathMarkup;
  onMove: (axis: number, value: number) => void;
  onSelect: (cell: number[]) => void;
  selected: number[];
}

/** One parameter axis. The middle node is the thumb of a native range input that ends at the node limits. */
function NodeAxis({ axis, knots, mathMarkup, onMove, vertical = false }: Omit<DrawingProps, "onSelect" | "selected"> & {
  axis: number;
  vertical?: boolean;
}) {
  const knot = knots[axis];
  return (
    <div
      className={`node-axis ${vertical ? "node-axis--vertical" : "node-axis--horizontal"}`}
      style={{ "--node": knot, "--node-min": KNOT_MIN, "--node-max": KNOT_MAX } as CSSProperties}
    >
      <input
        aria-label={`Middle node of axis rho ${axis + 1}`}
        aria-orientation={vertical ? "vertical" : "horizontal"}
        max={KNOT_MAX}
        min={KNOT_MIN}
        onChange={(event) => onMove(axis, Number(event.currentTarget.value))}
        step="0.01"
        type="range"
        value={knot}
      />
      {[0, knot, 1].map((value, index) => (
        <span aria-hidden="true" className="node-axis__label" data-near={Math.abs(value - knot) < 0.155 && index !== 1 ? "" : undefined} key={index} style={{ "--at": value } as CSSProperties}>
          {index === 1 ? <output aria-live="off">{formatNumber(value)}</output> : <b>{value}</b>}
          <InlineMath markup={mathMarkup.nodes[axis][index]} />
        </span>
      ))}
    </div>
  );
}

function CellButton({ cell, knots, onSelect, selected, style }: Omit<DrawingProps, "mathMarkup" | "onMove"> & {
  cell: number[];
  style?: CSSProperties;
}) {
  const extent = getCellBounds(knots, cell)
    .map(([lower, upper], axis) => `rho ${axis + 1} from ${formatNumber(lower)} to ${formatNumber(upper)}`)
    .join(", ");
  return (
    <button
      aria-label={`Cell ${labelCell(cell)}, ${extent}`}
      aria-pressed={cell.every((index, axis) => index === selected[axis])}
      onClick={() => onSelect(cell)}
      style={style}
      type="button"
    >
      <span>{cell.length === 1 ? `Cell ${cell[0] + 1}` : labelCell(cell)}</span>
    </button>
  );
}

function Grid1D({ knots, mathMarkup, onMove, onSelect, selected }: DrawingProps) {
  return (
    <div className="partition-one">
      <div
        aria-label="Cells of the one-dimensional grid"
        className="partition-cells"
        role="group"
        style={{ gridTemplateColumns: `${knots[0]}fr ${1 - knots[0]}fr` }}
      >
        {enumerateCells(knots).map((cell) => (
          <CellButton cell={cell} key={cell[0]} knots={knots} onSelect={onSelect} selected={selected} />
        ))}
      </div>
      <NodeAxis axis={0} knots={knots} mathMarkup={mathMarkup} onMove={onMove} />
    </div>
  );
}

function Grid2D({ knots, mathMarkup, onMove, onSelect, selected }: DrawingProps) {
  return (
    <div className="partition-two">
      <NodeAxis axis={1} knots={knots} mathMarkup={mathMarkup} onMove={onMove} vertical />
      <div
        aria-label="Cells of the two-dimensional grid"
        className="partition-cells"
        role="group"
        style={{
          gridTemplateColumns: `${knots[0]}fr ${1 - knots[0]}fr`,
          gridTemplateRows: `${1 - knots[1]}fr ${knots[1]}fr`,
        }}
      >
        {enumerateCells(knots).map((cell) => (
          <CellButton
            cell={cell}
            key={cell.join("-")}
            knots={knots}
            onSelect={onSelect}
            selected={selected}
            style={{ gridColumn: cell[0] + 1, gridRow: 2 - cell[1] }}
          />
        ))}
      </div>
      <NodeAxis axis={0} knots={knots} mathMarkup={mathMarkup} onMove={onMove} />
    </div>
  );
}

interface Segment {
  from: Point3;
  to: Point3;
}

function cubeSegments(knots: number[]): Segment[] {
  const levels = [[0, knots[0], 1], [0, knots[1], 1], [0, knots[2], 1]];
  const segments: Segment[] = [];

  // Each axis gets the complete tensor set of straight grid lines.
  for (const y of levels[1]) for (const z of levels[2]) {
    segments.push({ from: [0, y, z], to: [1, y, z] });
  }
  for (const x of levels[0]) for (const z of levels[2]) {
    segments.push({ from: [x, 0, z], to: [x, 1, z] });
  }
  for (const x of levels[0]) for (const y of levels[1]) {
    segments.push({ from: [x, y, 0], to: [x, y, 1] });
  }
  return segments;
}

function cellFaces(bounds: readonly [number, number][]): Point3[][] {
  const [[x0, x1], [y0, y1], [z0, z1]] = bounds;
  return [
    [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]],
    [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]],
    [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]],
    [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]],
    [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]],
    [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]],
  ];
}

function Grid3D({
  knots,
  selected,
  yaw,
  pitch,
  onDrag,
  onKeyDown,
}: {
  knots: number[];
  selected: number[];
  yaw: number;
  pitch: number;
  onDrag: (event: PointerEvent<SVGSVGElement>) => void;
  onKeyDown: (event: KeyboardEvent<SVGSVGElement>) => void;
}) {
  const [svgRef, size] = useSvgCanvas({ width: 420, height: 288 });
  const axes = useMemo(() => axisLabels.map((label, axis) => {
    const from: [number, number, number] = [-0.12, -0.12, -0.12];
    const to = [...from] as [number, number, number];
    to[axis] = 1.12;
    return { label, from, to };
  }), []);
  const projectedCorners = useMemo(
    () => [...cubeCorners, ...axes.flatMap((axis) => [axis.from, axis.to])].map((point) => projectPoint(point, yaw, pitch)),
    [axes, yaw, pitch],
  );
  const fit = useMemo(
    () => fitProjection(projectedCorners, size, cubePadding, selectionRadius),
    [projectedCorners, size],
  );
  const lines = useMemo(() => cubeSegments(knots).map((segment) => {
    const from = projectPoint(segment.from, yaw, pitch);
    const to = projectPoint(segment.to, yaw, pitch);
    return {
      from: mapProjection(from, fit),
      to: mapProjection(to, fit),
      depth: (from.depth + to.depth) / 2,
    };
  }).sort((a, b) => a.depth - b.depth), [fit, knots, yaw, pitch]);
  const bounds = getCellBounds(knots, selected);
  const faces = useMemo(() => cellFaces(bounds).map((face) => {
    const points = face.map((point) => mapProjection(projectPoint(point, yaw, pitch), fit));
    return { points, depth: points.reduce((sum, point) => sum + point.depth, 0) / points.length };
  }).sort((a, b) => a.depth - b.depth), [bounds, fit, pitch, yaw]);
  const projectedAxes = useMemo(() => axes.map((axis) => ({
    ...axis,
    from: mapProjection(projectPoint(axis.from, yaw, pitch), fit),
    to: mapProjection(projectPoint(axis.to, yaw, pitch), fit),
  })), [axes, fit, pitch, yaw]);
  const center = mapProjection(
    projectPoint(
      bounds.map(([lower, upper]) => (lower + upper) / 2) as [number, number, number],
      yaw,
      pitch,
    ),
    fit,
  );

  return (
    <svg
      aria-label={`Three-dimensional grid with cell ${labelCell(selected)} shaded. Arrow keys rotate it.`}
      className="partition-cube"
      onKeyDown={onKeyDown}
      onPointerCancel={onDrag}
      onPointerDown={onDrag}
      onPointerMove={onDrag}
      onPointerUp={onDrag}
      ref={svgRef}
      role="group"
      tabIndex={0}
      viewBox={`0 0 ${size.width} ${size.height}`}
    >
      {/* Translucent faces reveal the chosen volume without hiding the tensor lines. */}
      {faces.map((face, index) => (
        <polygon
          aria-hidden="true"
          className="partition-cube__cell"
          key={`${index}-${face.depth}`}
          points={face.points.map((point) => `${point.x},${point.y}`).join(" ")}
        />
      ))}
      {lines.map((line, index) => (
        <line
          className="partition-cube__line"
          key={`${index}-${line.depth}`}
          x1={line.from.x}
          x2={line.to.x}
          y1={line.from.y}
          y2={line.to.y}
        />
      ))}
      {projectedAxes.map((axis) => (
        <g aria-hidden="true" className="partition-cube__axis" key={axis.label}>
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
      <circle
        aria-hidden="true"
        className="partition-cube__selection"
        cx={center.x}
        cy={center.y}
        r={selectionRadius}
      />
    </svg>
  );
}

/** Move one interior node per parameter axis and select the cells that the nodes cut out. */
export default function GridPartitionExplorer({
  mathMarkup,
}: {
  mathMarkup: GridPartitionMathMarkup;
}) {
  const [dimension, setDimension] = useState<Dimension>(1);
  const [knots, setKnots] = useState<Record<Dimension, number[]>>({
    1: [...defaults[1]],
    2: [...defaults[2]],
    3: [...defaults[3]],
  });
  const [selected, setSelected] = useState<Record<Dimension, number[]>>({
    1: [0],
    2: [0, 0],
    3: [0, 0, 0],
  });
  const [yaw, setYaw] = useState(initialRotation.yaw);
  const [pitch, setPitch] = useState(initialRotation.pitch);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const drag = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const uid = useId();
  const activeKnots = knots[dimension];
  const activeCell = selected[dimension];
  const cells = enumerateCells(activeKnots);
  const bounds = getCellBounds(activeKnots, activeCell);

  const selectDimension = (next: Dimension, focus = false) => {
    setDimension(next);
    if (focus) tabs.current[dimensions.indexOf(next)]?.focus();
  };

  const moveTab = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (hasModifier(event)) return;
    let next = index;
    if (event.key === "ArrowLeft") next = (index + dimensions.length - 1) % dimensions.length;
    else if (event.key === "ArrowRight") next = (index + 1) % dimensions.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = dimensions.length - 1;
    else return;
    event.preventDefault();
    selectDimension(dimensions[next], true);
  };

  const updateKnot = (axis: number, value: number) => {
    setKnots((current) => ({
      ...current,
      [dimension]: current[dimension].map((knot, index) => index === axis ? value : knot),
    }));
  };

  const selectCell = (cell: number[]) => setSelected((current) => ({ ...current, [dimension]: cell }));

  const resetNodes = () => {
    setKnots((current) => ({ ...current, [dimension]: [...defaults[dimension]] }));
    selectCell(activeKnots.map(() => 0));
  };

  const rotateFromKeyboard = (event: KeyboardEvent<SVGSVGElement>) => {
    if (hasModifier(event)) return;
    const view = rotationForKey({ yaw, pitch }, event.key);
    if (!view) return;
    event.preventDefault();
    setYaw(view.yaw);
    setPitch(view.pitch);
  };

  const handleDrag = (event: PointerEvent<SVGSVGElement>) => {
    if (event.type === "pointerdown") {
      if (!event.isPrimary || event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
      return;
    }
    if (!drag.current || drag.current.pointerId !== event.pointerId) return;
    if (event.type === "pointermove") {
      const dx = event.clientX - drag.current.x;
      const dy = event.clientY - drag.current.y;
      drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
      setYaw((value) => value + dx * 0.6);
      setPitch((value) => clampPitch(value + dy * 0.6));
      return;
    }
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const rotate = (yawStep: number, pitchStep: number) => {
    setYaw((value) => value + yawStep);
    setPitch((value) => clampPitch(value + pitchStep));
  };

  return (
    <figure className="diagram-frame interactive-figure grid-partition-explorer" ref={replayEarlyEdits}>
      <div className="diagram-frame__body">
        <div aria-label="Grid dimensions" className="grid-partition-tabs" role="tablist">
          {dimensions.map((item, index) => (
            <button
              aria-controls={`${uid}-panel`}
              aria-selected={dimension === item}
              id={`${uid}-tab-${item}`}
              key={item}
              onClick={() => selectDimension(item)}
              onKeyDown={(event) => moveTab(event, index)}
              ref={(element) => { tabs.current[index] = element; }}
              role="tab"
              tabIndex={dimension === item ? 0 : -1}
              type="button"
            >
              {item}D
            </button>
          ))}
        </div>

        <section
          aria-labelledby={`${uid}-tab-${dimension}`}
          className="grid-partition-panel"
          id={`${uid}-panel`}
          role="tabpanel"
        >
          <div className="grid-partition-visual">
            {dimension === 1 && <Grid1D knots={activeKnots} mathMarkup={mathMarkup} onMove={updateKnot} onSelect={selectCell} selected={activeCell} />}
            {dimension === 2 && <Grid2D knots={activeKnots} mathMarkup={mathMarkup} onMove={updateKnot} onSelect={selectCell} selected={activeCell} />}
            {dimension === 3 && (
              <>
                <Grid3D knots={activeKnots} onDrag={handleDrag} onKeyDown={rotateFromKeyboard} pitch={pitch} selected={activeCell} yaw={yaw} />
                <div aria-label="Rotate three-dimensional grid" className="grid-rotation-controls" role="group">
                  <button onClick={() => rotate(-10, 0)} type="button">Rotate left</button>
                  <button onClick={() => rotate(10, 0)} type="button">Rotate right</button>
                  <button onClick={() => rotate(0, -10)} type="button">Tilt up</button>
                  <button onClick={() => rotate(0, 10)} type="button">Tilt down</button>
                  <button onClick={() => {
                    const reset = resetRotation();
                    setYaw(reset.yaw);
                    setPitch(reset.pitch);
                  }} type="button">Reset view</button>
                </div>
              </>
            )}
          </div>
          <div className="grid-partition-hint">
            <p>
              {dimension === 3
                ? "Drag the cube sideways to turn it, or select it with Tab and press the arrow keys."
                : "Drag a large round node along its axis, or select it with Tab and press the arrow keys. Click a cell to select it."}
            </p>
            <button onClick={resetNodes} type="button">Reset nodes</button>
          </div>

          {dimension === 3 && (
            <div className="grid-partition-controls">
              <fieldset>
                <legend>Middle node of each axis</legend>
                {activeKnots.map((knot, axis) => (
                  <label key={axis}>
                    <span>{axisLabels[axis]} <output aria-live="off">{formatNumber(knot)}</output></span>
                    <input
                      aria-label={`Middle node of axis rho ${axis + 1}`}
                      max={KNOT_MAX}
                      min={KNOT_MIN}
                      onChange={(event) => updateKnot(axis, Number(event.currentTarget.value))}
                      step="0.01"
                      type="range"
                      value={knot}
                    />
                  </label>
                ))}
              </fieldset>
              <fieldset>
                <legend>Select a cell</legend>
                <div className="grid-cell-controls">
                  {cells.map((cell) => (
                    <CellButton cell={cell} key={cell.join("-")} knots={activeKnots} onSelect={selectCell} selected={activeCell} />
                  ))}
                </div>
              </fieldset>
            </div>
          )}

          <div className="grid-partition-readout">
            <div className="grid-partition-readout__definitions">
              <GridDefinition knots={activeKnots} mathMarkup={mathMarkup} />
              <CellDefinition bounds={bounds} cell={activeCell} mathMarkup={mathMarkup} />
            </div>
            <p>
              <strong>{`Cell ${labelCell(activeCell)}`}</strong> has{" "}
              {bounds.map(([lower, upper], axis) => (
                <span key={axis}>{`width h${"₁₂₃"[axis]} = ${formatNumber(upper - lower)}${axis < bounds.length - 1 ? ", " : "."}`}</span>
              ))}
            </p>
            <SettledStatus text={`Cell ${labelCell(activeCell)} has ${bounds.map(([lower, upper], axis) => `width h${"₁₂₃"[axis]} = ${formatNumber(upper - lower)}`).join(", ")}.`} />
          </div>
        </section>
      </div>
      <figcaption>
        The end nodes are fixed at 0 and 1. The cells fill the whole box wherever you put the middle
        nodes, so the grid itself adds no approximation. The approximation enters later, when the
        unknown function is restricted to one polynomial per cell.
      </figcaption>
    </figure>
  );
}
