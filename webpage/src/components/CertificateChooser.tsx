import { useId, useState } from "react";

import type { CertificateKey } from "../data/certificate-data.ts";
import { certificateFields, initialCertificateDraft, readCertificateDraft, type CertificateDraft } from "../lib/certificate-form.ts";
import { hasModifier } from "../lib/bernstein-plot.ts";
import { replayEarlyEdits } from "../lib/early-edits.ts";
import { ExplorerField } from "./ExplorerField.tsx";
import { DisplayMath } from "./RenderedMath.tsx";
import { TermText } from "./TermText.tsx";

export interface CertificateOption {
  key: CertificateKey;
  label: string;
  description: string;
  command: string;
  constraintCount: string;
  boundaryNote: string;
  formulaMarkup: readonly string[];
  href: string;
}

const settings = {
  increment: () => ({ label: "Elevation increment d", hint: "0 to 8" }),
  order: () => ({ label: "Gram order r", hint: "Blank means the minimum" }),
  window: (key: CertificateKey) => ({ label: key === "sparseputinar" ? "Window side b (CliqueSize)" : "Window side w (BandWidth)", hint: "1 to 9" }),
};
const show = (value: number | number[]) => (Array.isArray(value) ? `(${value.join(", ")})` : `${value}`);

/** Compare the six certificates on one problem. Counts follow every valid edit. */
export default function CertificateChooser({ options }: { options: CertificateOption[] }) {
  const [selected, setSelected] = useState(0);
  const [draft, setDraft] = useState<CertificateDraft>(initialCertificateDraft);
  const panelId = useId();
  const option = options[selected];
  const { errors, result } = readCertificateDraft(option.key, draft);
  const change = (next: Partial<CertificateDraft>) => setDraft((current) => ({ ...current, ...next }));

  const focusTab = (index: number) => {
    setSelected(index);
    document.getElementById(`${panelId}-tab-${index}`)?.focus();
  };
  const move = (index: number, direction: number) => focusTab((index + direction + options.length) % options.length);

  const shape = result?.shape;
  // Sparse blocks carry a running number, so windows of one term share one line.
  const blocks = new Map<string, { count: number; dimension: number }>();
  for (const block of shape?.blocks ?? []) {
    const term = block.label.replace(/ Gram block \d+$/, "");
    blocks.set(term, { count: (blocks.get(term)?.count ?? 0) + 1, dimension: block.dimension });
  }

  return (
    <figure aria-label="Certificate calculator" className="diagram-frame interactive-figure certificate-chooser" ref={replayEarlyEdits}>
      <div className="diagram-frame__body">
        <p className="certificate-origin"><strong>Your problem</strong> <code>L = E &gt;= 0</code></p>
        <div className="explorer-fields">
          <ExplorerField error={errors.nPar} hint="1 to 3" label="Parameters" onChange={(nPar) => change({ nPar })} value={draft.nPar} />
          <ExplorerField error={errors.cells} hint="1 to 12" label="Grid cells in total" onChange={(cells) => change({ cells })} value={draft.cells} />
          <ExplorerField error={errors.degree} hint="0 to 8, the same for every parameter" label="Degree M of E" onChange={(degree) => change({ degree })} value={draft.degree} />
          <ExplorerField error={errors.matrixSize} hint="1 to 4" label="E is n × n, n" onChange={(matrixSize) => change({ matrixSize })} value={draft.matrixSize} />
          <label className="explorer-field"><span>Meaning of E ≥ 0</span>
            <select onChange={(event) => change({ mode: event.target.value as CertificateDraft["mode"] })} value={draft.mode}>
              <option value="semidefinite">Symmetric E, semidefinite</option><option value="elementwise">Full E, entry by entry</option>
            </select>
          </label>
          <label className="explorer-field"><span>Parameter rate in E</span>
            <select onChange={(event) => change({ rates: event.target.value === "yes" })} value={draft.rates ? "yes" : "none"}>
              <option value="none">Absent</option><option value="yes">Present, through rhodiff</option>
            </select>
          </label>
          {draft.rates ? <ExplorerField error={errors.rateBounds} hint="One line for each parameter: lower bound, then upper bound, such as -1 1" label="RateBounds" onChange={(rateBounds) => change({ rateBounds })} rows={3} value={draft.rateBounds} /> : null}
        </div>
        <div aria-label="Finite certificate method" className="certificate-tabs" role="tablist">
          {options.map((item, index) => (
            <button
              aria-controls={`${panelId}-panel`}
              aria-selected={selected === index}
              id={`${panelId}-tab-${index}`}
              key={item.key}
              onClick={() => setSelected(index)}
              onKeyDown={(event) => {
                if (hasModifier(event)) return;
                if (event.key === "ArrowLeft" || event.key === "ArrowUp") { event.preventDefault(); move(index, -1); }
                if (event.key === "ArrowRight" || event.key === "ArrowDown") { event.preventDefault(); move(index, 1); }
                if (event.key === "Home") { event.preventDefault(); focusTab(0); }
                if (event.key === "End") { event.preventDefault(); focusTab(options.length - 1); }
              }}
              role="tab"
              tabIndex={selected === index ? 0 : -1}
              type="button"
            >
              <strong>{item.label}</strong>
              <code>{item.command}</code>
            </button>
          ))}
        </div>
        <section aria-labelledby={`${panelId}-tab-${selected}`} id={`${panelId}-panel`} role="tabpanel">
          <h3><span>{result ? `${option.label}: ` : option.label}</span>{result ? <code>{result.call}</code> : null}</h3>
          <p><TermText>{option.description}</TermText></p>
          <div className="certificate-formula">
            {option.formulaMarkup.map((markup, index) => (
              <DisplayMath className="certificate-formula__row" key={`${option.key}-${index}`} markup={markup} />
            ))}
          </div>
          {certificateFields[option.key].length ? (
            <div className="explorer-fields">
              {certificateFields[option.key].map((field) => (
                <ExplorerField {...settings[field](option.key)} error={errors[field]} key={`${option.key}-${field}`} onChange={(value) => change({ [field]: value })} value={draft[field]} />
              ))}
            </div>
          ) : null}
          <div aria-live="polite">
            {result && shape ? <>
              <div className="certificate-shape-readout">
                <p><strong>Total constraints</strong> <span>{shape.totalConstraints}</span></p>
                <p><strong><TermText>Largest PSD block</TermText></strong> <span>{Math.max(...(shape.blocks.length ? shape.blocks.map((block) => block.dimension) : [draft.mode === "semidefinite" ? result.matrixSize : 1]))}</span></p>
                <p><strong><TermText>{shape.coefficientTests ? "Coefficient tests" : "Gram PSD blocks"}</TermText></strong> <span>{shape.coefficientTests || shape.psdBlocks}</span></p>
                <p><strong>Coefficient identities</strong> <span>{shape.coefficientIdentities}</span></p>
                <p><strong>Matching degree</strong> <span>{show(shape.targetDegree)}</span></p>
              </div>
              {shape.effectiveSelector === option.key ? null : <p><strong>{`This window returns ${options.find((item) => item.key === shape.effectiveSelector)?.label}.`}</strong> The counts above are for that certificate.</p>}
              {result.rateRows ? <p>{`The rate box has ${result.rateRows} distinct ${result.rateRows === 1 ? "vertex" : "vertices"}, so every cell is certified ${result.rateRows === 1 ? "once" : `${result.rateRows} times`}.`}</p> : null}
              {blocks.size ? <div className="gram-block-list"><strong>{`Gram blocks of one certificate${shape.copies > 1 ? `, repeated ${shape.copies} times` : ""}`}</strong><ul>{[...blocks].map(([term, block]) => <li key={term}>{`${term}: ${block.count} block${block.count === 1 ? "" : "s"} of size ${block.dimension} × ${block.dimension}`}</li>)}</ul></div> : null}
              <details className="certificate-transcript">
                <summary>MATLAB code for these inputs</summary>
                <pre><code>{result.transcript}</code></pre>
                <p>MATLAB prints <code>{`constraints = ${shape.totalConstraints}`}</code>. Continue with <code>selected.toYalmip()</code> to get the YALMIP constraints.</p>
              </details>
            </> : <p className="explorer-pending">{`The counts for ${option.label} appear when every marked field is valid.`}</p>}
          </div>
          <p><strong>Count:</strong> <TermText>{option.constraintCount}</TermText></p>
          <p><strong>If it fails:</strong> <TermText>{option.boundaryNote}</TermText></p>
          <a href={option.href}>{`Open the ${option.label} mathematics →`}</a>
        </section>
      </div>
      <figcaption>Set the problem once and switch between the six certificates. The counts are the constraints that <code>pdlmi</code> stores, before the solver starts.</figcaption>
    </figure>
  );
}
