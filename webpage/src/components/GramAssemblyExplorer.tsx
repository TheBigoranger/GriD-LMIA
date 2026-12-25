import { useState } from "react";

import { gramIdentity, gramTerms, minimumGramOrder, readGramDraft, type GramFamily } from "../lib/assembly-plans.ts";
import { formatNumber } from "../lib/bernstein-plot.ts";
import { replayEarlyEdits } from "../lib/early-edits.ts";
import { ExplorerField } from "./ExplorerField.tsx";
import { currentLabel, LabelPicker, labelTint } from "./LabelPicker.tsx";
import { TermText } from "./TermText.tsx";

type GramDraft = Parameters<typeof readGramDraft>[0];

const familyNames = { putinar: "Putinar", sparseputinar: "SparsePutinar", sparsefullbox: "SparseFullBox", fullbox: "FullBox" };
const same = (left: readonly number[], right: readonly number[]) => left.join() === right.join();
const show = (label: readonly number[]) => (label.length === 1 ? `${label[0]}` : `(${label.join(",")})`);

/** Draw every Gram matrix of one certificate and color its entries by the coefficient that they feed. */
export default function GramAssemblyExplorer({ start = {} }: { start?: Partial<GramDraft> }) {
  const [draft, setDraft] = useState<GramDraft>({ family: "putinar", axes: 1, degree: "2", order: "", window: "2", ...start });
  const [chosen, setChosen] = useState([1]);
  const { model, errors, call } = readGramDraft(draft);
  const change = (next: Partial<typeof draft>) => setDraft((current) => ({ ...current, ...next }));
  const sparse = draft.family === "sparseputinar" || draft.family === "sparsefullbox";
  const largest = draft.axes === 1 ? 4 : 2;

  const target = model ? currentLabel(chosen, model.targetDegree) : [0];
  const terms = model ? gramTerms(model) : [];
  const identity = model ? gramIdentity(model, target) : [];

  return (
    <figure aria-label="Gram matrices of one certificate" className="diagram-frame interactive-figure gram-explorer" ref={replayEarlyEdits}>
      <div className="diagram-frame__body explorer-stack">
        <div className="explorer-fields">
          <label className="explorer-field"><span>Certificate</span>
            <select onChange={(event) => change({ family: event.target.value as GramFamily })} value={draft.family}>
              {Object.entries(familyNames).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </select>
          </label>
          <label className="explorer-field"><span>Parameters</span>
            <select onChange={(event) => change({ axes: Number(event.target.value), degree: "2", order: "" })} value={draft.axes}>
              <option value={1}>1</option><option value={2}>2</option>
            </select>
          </label>
          <ExplorerField error={errors.degree} label="Residual degree M" onChange={(degree) => change({ degree })} value={draft.degree}
            hint={draft.axes === 1 ? `0 to ${2 * largest}` : `One or two numbers, 0 to ${2 * largest}`} />
          <ExplorerField error={errors.order} label="Gram order r" onChange={(order) => change({ order })} value={draft.order}
            hint={`Up to ${largest}. Blank means the minimum${model ? `, here ${show(minimumGramOrder(model.residualDegree))}` : ""}.`} />
          {sparse ? <ExplorerField error={errors.window} label={draft.family === "sparseputinar" ? "Window side b" : "Window side w"}
            onChange={(window) => change({ window })} value={draft.window} hint="1 to 9" /> : null}
        </div>
        {model === null ? <p className="explorer-pending">The matrices appear when every marked field is valid.</p> : <>
          <p aria-live="polite" className="gram-explorer__state">
            <code>{call}</code>{" "}
            {model.effectiveFamily === "direct"
              ? <span>{`returns Direct: ${model.targetLabels.length} coefficient ${model.targetLabels.length === 1 ? "test" : "tests"} and no Gram matrices.`}</span>
              : <TermText>{`${model.effectiveFamily === draft.family ? "stores" : `returns ${familyNames[model.effectiveFamily]} and stores`} ${model.blocks.length} PSD block${model.blocks.length === 1 ? "" : "s"} and ${model.targetLabels.length} coefficient ${model.targetLabels.length === 1 ? "identity" : "identities"}. The largest block has side ${Math.max(...model.blocks.map((block) => block.psdDimension))}.`}</TermText>}
          </p>
          {model.effectiveFamily === "direct" ? null : <>
            <LabelPicker degree={model.targetDegree} legend={`Coefficient label k at matching degree ${show(model.targetDegree)}`} onChange={setChosen} tinted value={target} />
            <p aria-live="polite" className="gram-identity">
              <code>{`C[${target.join(",")}] = ${identity.map((item) =>
                `${Math.abs(item.weight - 1) < 1e-12 ? "" : `${formatNumber(item.weight, 4)}·`}${item.name}[${item.pair.map(show).join(", ")}]`).join(" + ") || "0"}`}</code>
              {identity.length ? null : <span>No window reaches this label, so the certificate requires a zero coefficient here.</span>}
            </p>
            <div className="gram-matrices">
              {terms.map((term) => {
                const feeding = term.entries.flat().filter((entry) => entry.windows && same(entry.target, target)).length;
                return <section key={term.name}>
                  <h4>{term.name} <small>{`weight ${term.generator}`}</small></h4>
                  <div
                    aria-label={`${term.name}, ${term.labels.length} by ${term.labels.length}. ${feeding} ${feeding === 1 ? "entry feeds" : "entries feed"} label ${show(target)}.`}
                    className="gram-matrix"
                    role="img"
                    style={{ gridTemplateColumns: `auto repeat(${term.labels.length}, minmax(0, 2.5rem))` }}
                  >
                    <span />
                    {term.labels.map((label) => <b key={label.join()}>{label.join(",")}</b>)}
                    {term.entries.map((row, index) => [
                      <b key={`row-${index}`}>{term.labels[index].join(",")}</b>,
                      ...row.map((entry, column) => (
                        <i
                          className={entry.windows === 0 ? "is-empty" : same(entry.target, target) ? "is-chosen" : undefined}
                          key={column}
                          onClick={entry.windows ? () => setChosen(entry.target) : undefined}
                          style={entry.windows ? labelTint(entry.target, model.targetDegree) : undefined}
                        >{entry.windows ? entry.target.join(",") : ""}</i>
                      )),
                    ])}
                  </div>
                  {term.windowCount > 1 ? <p>{`Sum of ${term.windowCount} window blocks, each ${term.windowShape.reduce((product, value) => product * value, 1)} × ${term.windowShape.reduce((product, value) => product * value, 1)}`}</p> : null}
                </section>;
              })}
            </div>
          </>}
        </>}
      </div>
      <figcaption>Each square is one Gram entry. Its number and color name the coefficient that the entry feeds. Choose a label to outline its entries and read the equation. An off-diagonal pair is written once with its doubled weight, and for an n × n target each square is an n × n block.{sparse ? <span> An empty square belongs to no window and is fixed at zero.</span> : null}</figcaption>
    </figure>
  );
}
