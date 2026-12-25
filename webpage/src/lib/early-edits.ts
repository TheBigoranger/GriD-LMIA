type Field = (HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) & {
  /** React compares an event with this copy of the value and drops events that change nothing. */
  _valueTracker?: { setValue(value: string): void };
};

/** Value that the server HTML gave to a field. */
function servedValue(field: Field): string {
  if (!(field instanceof HTMLSelectElement)) return field.defaultValue;
  return ([...field.options].find((option) => option.defaultSelected) ?? field.options[0]).value;
}

/**
 * Ref for the outer element of an explorer. A visitor, or the browser after Back, can change a field
 * before React attaches. React keeps that value on screen without telling the state, so this sends the
 * missing event for every changed field, in the order of the page. Other fields are left alone.
 */
export function replayEarlyEdits(figure: HTMLElement | null): void {
  const fields = figure?.querySelectorAll<Field>("input, select, textarea") ?? [];
  const edits = [...fields].flatMap((field) => {
    if (field instanceof HTMLInputElement && field.type === "radio") return field.checked && !field.defaultChecked ? [{ field, value: null }] : [];
    const served = servedValue(field);
    if (field.value === served) return [];
    return [{ field, value: field.value, served, caret: field instanceof HTMLSelectElement ? null : [field.selectionStart, field.selectionEnd] }];
  });
  // React attaches the ref while it still commits. The microtask runs after that, when events work.
  queueMicrotask(() => {
    for (const { field, value, served, caret } of edits) {
      // An earlier edit can replace the fields that depend on it.
      if (!field.isConnected) continue;
      if (value === null) {
        field._valueTracker?.setValue("false");
        field.click();
        continue;
      }
      // The render after an earlier edit puts the state back into the later fields.
      if (field.value !== value) {
        field.value = value;
        // A slider has no caret and reports null.
        if (caret && caret[0] !== null) (field as HTMLInputElement).setSelectionRange(caret[0], caret[1]);
      }
      field._valueTracker?.setValue(served);
      field.dispatchEvent(new Event(field instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
    }
  });
}
