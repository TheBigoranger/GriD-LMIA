import { useState } from "react";

import { readProductDraft, type ProductRoute } from "../lib/assembly-plans.ts";
import { formatList, formatNumber } from "../lib/bernstein-plot.ts";
import { replayEarlyEdits } from "../lib/early-edits.ts";
import { ExplorerField } from "./ExplorerField.tsx";
import { currentLabel, LabelPicker } from "./LabelPicker.tsx";

/** List the coefficient pairs that build one coefficient of a product. */
export default function ProductPlanExplorer() {
  const [draft, setDraft] = useState({ leftDegree: "1", rightDegree: "1", route: "numeric" as ProductRoute, left: "4 2", right: "0.5 3" });
  const [chosen, setChosen] = useState([1]);
  const { plan, errors } = readProductDraft(draft);
  const change = (next: Partial<typeof draft>) => setDraft((current) => ({ ...current, ...next }));

  const target = plan ? currentLabel(chosen, plan.outputDegree) : [0];
  const pairs = plan ? plan.contributions.filter((item) => item.target.join() === target.join()) : [];

  return (
    <figure aria-label="Coefficient pairs of one product coefficient" className="diagram-frame interactive-figure plan-explorer" ref={replayEarlyEdits}>
      <div className="diagram-frame__body explorer-stack">
        <div className="explorer-fields">
          <label className="explorer-field"><span>Factors P and Q</span>
            <select onChange={(event) => change({ route: event.target.value as ProductRoute })} value={draft.route}>
              <option value="numeric">Both known</option>
              <option value="known-affine">P known, Q unknown</option>
              <option value="affine-known">P unknown, Q known</option>
            </select>
          </label>
          <ExplorerField error={errors.leftDegree} hint="0 to 3 per parameter, such as 1 or 1 2" label="Degree of P" onChange={(leftDegree) => change({ leftDegree })} value={draft.leftDegree} />
          <ExplorerField error={errors.rightDegree} hint="0 to 3 per parameter" label="Degree of Q" onChange={(rightDegree) => change({ rightDegree })} value={draft.rightDegree} />
          {draft.route === "numeric" ? <>
            <ExplorerField error={errors.left} hint="Last label varies fastest" label="Coefficients of P" onChange={(left) => change({ left })} value={draft.left} />
            <ExplorerField error={errors.right} hint="Last label varies fastest" label="Coefficients of Q" onChange={(right) => change({ right })} value={draft.right} />
          </> : null}
        </div>
        {plan === null ? <p className="explorer-pending">The pairs appear when every marked field is valid.</p> : <>
          <p aria-live="polite" className="plan-row">
            {plan.outputCoefficients
              ? <span><strong>Coefficients of PQ:</strong> <code>{`[${formatList(plan.outputCoefficients)}]`}</code></span>
              : <span>{`PQ has ${plan.labelCounts[2]} coefficients. Each one stays affine in the unknown factor.`}</span>}
          </p>
          <LabelPicker degree={plan.outputDegree} legend="Coefficient of PQ" onChange={setChosen} value={target} />
          <div className="table-scroll"><table className="plan-weights">
            <caption>{`(PQ)[${target.join(",")}] is the weighted sum of these products`}</caption>
            <thead><tr><th scope="col">Product</th><th scope="col">Weight</th></tr></thead>
            <tbody>
              {pairs.map((item) => <tr key={item.left.join()}><th scope="row">{`P[${item.left.join(",")}] Q[${item.right.join(",")}]`}</th><td>{formatNumber(item.weight)}</td></tr>)}
            </tbody>
          </table></div>
        </>}
      </div>
      <figcaption>The labels of P and Q add up to the label of PQ. The weights sum to 1 and are the same for known and unknown factors. The order of P and Q is kept, which matters for matrices.</figcaption>
    </figure>
  );
}
