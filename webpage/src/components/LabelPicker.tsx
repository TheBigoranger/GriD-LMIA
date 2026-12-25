import { useId, type CSSProperties } from "react";

/** Background shared by a target label and every matrix entry that feeds it. */
export function labelTint(label: readonly number[], degree: readonly number[]): CSSProperties {
  const share = (axis: number) => (degree[axis] ? label[axis] / degree[axis] : 0);
  const strength = degree.length === 1 ? 32 : 12 + 34 * share(1);
  const hue = `color-mix(in srgb, var(--diagram-second) ${Math.round(100 * share(0))}%, var(--diagram-input))`;
  return { background: `color-mix(in srgb, ${hue} ${Math.round(strength)}%, var(--sl-color-bg))`, color: "var(--sl-color-white)" };
}

/**
 * Choose one coefficient label. One parameter gives a row. Two parameters give the label lattice,
 * with the first index to the right and the second one upward.
 */
export function LabelPicker({ degree, value, onChange, legend, tinted = false }: {
  degree: readonly number[];
  value: readonly number[];
  onChange: (label: number[]) => void;
  legend: string;
  tinted?: boolean;
}) {
  const name = useId();
  const columns = Array.from({ length: degree[0] + 1 }, (_, first) => first);
  const labels = degree.length === 1
    ? columns.map((first) => [first])
    : Array.from({ length: degree[1] + 1 }, (_, row) => degree[1] - row)
      .flatMap((second) => columns.map((first) => [first, second]));
  return (
    <fieldset className="label-picker">
      <legend>{legend}</legend>
      <div className="label-picker__grid" style={{ "--label-columns": columns.length } as CSSProperties}>
        {labels.map((label) => (
          <label key={label.join()} style={tinted ? labelTint(label, degree) : undefined}>
            <input autoComplete="off" checked={label.join() === value.join()} name={name} onChange={() => onChange(label)} type="radio" />
            <span>{label.join(",")}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Keep a chosen label when it still exists, otherwise return the middle one. */
export function currentLabel(chosen: readonly number[], degree: readonly number[]): number[] {
  return chosen.length === degree.length && chosen.every((value, axis) => value <= degree[axis])
    ? [...chosen]
    : degree.map((value) => Math.floor(value / 2));
}
