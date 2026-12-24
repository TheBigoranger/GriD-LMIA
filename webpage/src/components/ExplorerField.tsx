import { useId } from "react";

/** Labelled text input whose message belongs to this input alone. */
export function ExplorerField({ label, value, onChange, error, hint, rows }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  /** Shows a text area of this height for input with several lines. */
  rows?: number;
}) {
  const id = useId();
  const shared = {
    id,
    value,
    "aria-describedby": `${id}-hint ${id}-error`,
    "aria-invalid": Boolean(error),
    autoComplete: "off",
    spellCheck: false,
  };
  return (
    <div className="explorer-field">
      <label htmlFor={id}>{label}</label>
      {rows
        ? <textarea {...shared} onChange={(event) => onChange(event.target.value)} rows={rows} />
        : <input {...shared} onChange={(event) => onChange(event.target.value)} />}
      <span className="explorer-field__hint" id={`${id}-hint`}>{hint}</span>
      <span className="explorer-field__error" id={`${id}-error`} role="alert">{error}</span>
    </div>
  );
}
