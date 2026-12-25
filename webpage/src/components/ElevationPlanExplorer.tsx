import { useState } from "react";

import { readElevationDraft } from "../lib/assembly-plans.ts";
import { formatList, formatNumber } from "../lib/bernstein-plot.ts";
import { replayEarlyEdits } from "../lib/early-edits.ts";
import { ExplorerField } from "./ExplorerField.tsx";
import { currentLabel, LabelPicker } from "./LabelPicker.tsx";

/** Show how one elevated coefficient averages the old ones, in one or two parameters. */
export default function ElevationPlanExplorer() {
  const [draft, setDraft] = useState({ source: "2", target: "3", coefficients: "0.4 -0.15 0.4" });
  const [chosen, setChosen] = useState([1]);
  const { plan, errors } = readElevationDraft(draft);
  const change = (next: Partial<typeof draft>) => setDraft((current) => ({ ...current, ...next }));

  const target = plan ? currentLabel(chosen, plan.targetDegree) : [0];
  const entries = plan ? plan.entries.filter((entry) => entry.target.join() === target.join()) : [];
  const valueAt = (label: readonly number[], degree: readonly number[], values: readonly number[]) =>
    values[label.reduce((index, value, axis) => index * (degree[axis] + 1) + value, 0)];

  return (
    <figure aria-label="Weights of one elevated coefficient" className="diagram-frame interactive-figure plan-explorer" ref={replayEarlyEdits}>
      <div className="diagram-frame__body explorer-stack">
        <div className="explorer-fields">
          <ExplorerField error={errors.source} hint="0 to 4 per parameter, such as 2 or 1 1" label="Old degree" onChange={(source) => change({ source })} value={draft.source} />
          <ExplorerField error={errors.target} hint="At most 4 per parameter" label="New degree" onChange={(value) => change({ target: value })} value={draft.target} />
          <ExplorerField error={errors.coefficients} hint="Last label varies fastest" label="Old coefficients" onChange={(coefficients) => change({ coefficients })} value={draft.coefficients} />
        </div>
        {plan === null ? <p className="explorer-pending">The weights appear when every marked field is valid.</p> : <>
          <p aria-live="polite" className="plan-row"><strong>New coefficients:</strong> <code>{`[${formatList(plan.transformed)}]`}</code></p>
          <LabelPicker degree={plan.targetDegree} legend="New coefficient" onChange={setChosen} value={target} />
          <div className="table-scroll"><table className="plan-weights">
            <caption>{`Coefficient [${target.join(",")}] is ${formatNumber(valueAt(target, plan.targetDegree, plan.transformed))}, the weighted average of these old coefficients`}</caption>
            <thead><tr><th scope="col">Old label</th><th scope="col">Weight</th><th scope="col">Value</th><th scope="col">Weight × value</th></tr></thead>
            <tbody>
              {entries.map((entry) => {
                const value = valueAt(entry.source, plan.sourceDegree, plan.sourceCoefficients);
                return <tr key={entry.source.join()}><th scope="row">[{entry.source.join(",")}]</th><td>{formatNumber(entry.weight)}</td><td>{formatNumber(value)}</td><td>{formatNumber(entry.weight * value)}</td></tr>;
              })}
            </tbody>
          </table></div>
        </>}
      </div>
      <figcaption>The weights are at least 0 and sum to 1. They depend on the two degrees only, so the package computes them once and reuses them on every cell.</figcaption>
    </figure>
  );
}
