import { useState } from "react";

import { basisCurves, weightedAverage } from "../lib/basis-explorer.ts";
import { formatNumber } from "../lib/bernstein-plot.ts";
import BernsteinPlot from "./BernsteinPlot.tsx";

/** Coefficients of q = 1 + 2a - a^2, the cost weight on cell 1 of the running example. */
const coefficients = [1, 2, 2];
const names = ["B₀²", "B₁²", "B₂²"];
const tones = ["first", "second", "result"] as const;
const series = basisCurves(2).map((points, label) => ({ label: names[label], points, tone: tones[label] }));

/** The three degree-two weights, with a table that averages one coefficient row at a movable point. */
export default function BernsteinBasisExplorer() {
  const [alpha, setAlpha] = useState(0.25);
  const { rows, weightSum, value } = weightedAverage(coefficients, alpha);

  return (
    <div className="basis-explorer">
      <BernsteinPlot
        ariaLabel="The three degree-two Bernstein weights over one cell"
        includeY={[0, 1]}
        marker={{ x: alpha, y: weightSum }}
        onMarkerChange={setAlpha}
        series={series}
        xLabel="α"
      />
      <p>Drag along the plot, or focus the dot and press the arrow keys. The dot is the sum of the three heights, so it stays at 1.</p>
      <div className="table-scroll"><table>
        <caption>{`Value of q at α = ${formatNumber(alpha, 3)} as a weighted average of its coefficients`}</caption>
        <thead>
          <tr><th scope="col">Label i</th><th scope="col">Weight</th><th scope="col">Coefficient</th><th scope="col">Product</th></tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              <td>{formatNumber(row.weight, 4)}</td>
              <td>{row.coefficient}</td>
              <td>{formatNumber(row.product, 4)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr><th scope="row">Sum</th><td>{formatNumber(weightSum, 4)}</td><td /><td><strong>{formatNumber(value, 5)}</strong></td></tr>
        </tfoot>
      </table></div>
    </div>
  );
}
