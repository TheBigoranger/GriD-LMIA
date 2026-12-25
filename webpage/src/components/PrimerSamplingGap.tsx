import { useMemo, useState } from "react";

import BernsteinPlot from "./BernsteinPlot.tsx";
import PrimerFigure from "./PrimerFigure.tsx";
import SettledStatus from "./SettledStatus.tsx";
import { formatNumber } from "../lib/bernstein-plot.ts";
import { lowerLimit, sampledBound } from "../lib/primer-sampling.ts";

const limitPoints = Array.from({ length: 81 }, (_, index) => ({ x: index / 80, y: lowerLimit(index / 80) }));

/** Impose the inequality at a few samples and look at the target between them. */
export default function PrimerSamplingGap() {
  const [count, setCount] = useState(3);
  const model = useMemo(() => sampledBound(count), [count]);

  return (
    <PrimerFigure
      caption="With samples at 0, 0.5, and 1, the target S = 2aP − q is zero at each sample and falls to −0.2917 at ρ = 0.25. More samples make the dips shallower, but every interval still has one."
      task="Move the slider to add sample points, and watch the shaded dips between them."
    >
      <label className="primer-slider">
        <span>Sample points: <strong>{count}</strong></span>
        <input
          aria-valuetext={`${count} sample points`}
          max={9}
          min={3}
          onChange={(event) => setCount(Number(event.target.value))}
          type="range"
          value={count}
        />
      </label>
      <div className="primer-plot primer-plot--short">
        <BernsteinPlot
          ariaLabel={`Best P for ${count} samples, drawn with straight pieces, and the lower limit q over 2a`}
          controls={[{ label: "Sampled values", coefficients: model.nodes, tone: "second", filled: true }]}
          includeY={[0.2, 0.75]}
          series={[
            { label: "Lower limit q/(2a)", points: limitPoints, tone: "first", shortLabel: "limit" },
            { label: "Best sampled P", points: model.nodes.map((y, index) => ({ x: index / (count - 1), y })), tone: "second", shortLabel: "P" },
          ]}
        />
      </div>
      <div className="primer-plot primer-plot--short primer-plot--shaded">
        <BernsteinPlot
          ariaLabel="Target S for the best sampled P. The shaded parts below zero are violations."
          controls={[{ label: "Samples", coefficients: Array<number>(count).fill(0), tone: "second", filled: true }]}
          includeY={[-0.3, 0.05]}
          marker={model.worst}
          series={[{ label: "S = 2aP − q, shaded where violated", points: model.target, tone: "second", shortLabel: "S" }]}
        />
      </div>
      <div className="elevation-readout">
        <dl>
          <div><dt>Worst violation</dt><dd>{formatNumber(model.worst.y, 4)}</dd><dd>{`at ρ = ${formatNumber(model.worst.x, 4)}`}</dd></div>
          <div><dt>Violated intervals</dt><dd>{`${model.violated} of ${count - 1}`}</dd><dd>between samples</dd></div>
          <div><dt>Average of P</dt><dd>{formatNumber(model.average, 4)}</dd><dd>a valid P has at least 0.574</dd></div>
        </dl>
        <SettledStatus text={`Worst violation ${formatNumber(model.worst.y, 4)} at ρ = ${formatNumber(model.worst.x, 4)}. ${model.violated} of ${count - 1} intervals are violated.`} />
      </div>
    </PrimerFigure>
  );
}
