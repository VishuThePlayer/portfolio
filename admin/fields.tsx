import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useId, type ReactNode } from "react";

// The form controls every editor is built from.

type FieldProps = { label: string; hint?: string };

type TextFieldProps = FieldProps & { value: string; onChange: (value: string) => void; type?: "text" | "email" | "url" | "date"; placeholder?: string };

export function TextField({ label, hint, value, onChange, type = "text", placeholder }: TextFieldProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type={type} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export function NumberField({ label, hint, value, onChange }: FieldProps & { value: number; onChange: (value: number) => void }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="number" value={value} onChange={(event) => onChange(event.target.valueAsNumber || 0)} />
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

type TextAreaProps = FieldProps & { value: string; onChange: (value: string) => void; rows?: number; mono?: boolean };

export function TextArea({ label, hint, value, onChange, rows = 3, mono = false }: TextAreaProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={rows} value={value} className={mono ? "mono" : undefined} onChange={(event) => onChange(event.target.value)} />
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export function Checkbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="checkbox">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

type SelectProps<T extends string> = FieldProps & { value: T; options: readonly T[]; onChange: (value: T) => void };

export function Select<T extends string>({ label, value, options, onChange }: SelectProps<T>) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value as T)}>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </div>
  );
}

type RowsProps<T> = {
  label: string;
  items: T[];
  onChange: (items: T[]) => void;
  /** Draws one item. Call `change` with the item's new value. */
  children: (item: T, change: (item: T) => void, index: number) => ReactNode;
  /** A new, empty item. Leave out for lists that can only be reordered. */
  blank?: () => T;
  addLabel?: string;
};

/** A list whose items can be edited, moved up and down, removed and added. */
export function Rows<T>({ label, items, onChange, children, blank, addLabel = "Add" }: RowsProps<T>) {
  const replace = (index: number, item: T) => onChange(items.map((existing, position) => (position === index ? item : existing)));
  const remove = (index: number) => onChange(items.filter((_, position) => position !== index));
  const move = (index: number, by: number) => {
    const next = [...items];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    onChange(next);
  };

  return (
    <fieldset className="rows">
      <legend>{label}</legend>
      {items.map((item, index) => (
        // Items have no stable id, and editing one must not remount it, so the position is the key.
        <div className="row" key={index}>
          <div className="row-body">{children(item, (next) => replace(index, next), index)}</div>
          <div className="row-actions">
            <button type="button" className="icon" title="Move up" aria-label="Move up" disabled={index === 0} onClick={() => move(index, -1)}>
              <ArrowUp size={14} />
            </button>
            <button type="button" className="icon" title="Move down" aria-label="Move down" disabled={index === items.length - 1} onClick={() => move(index, 1)}>
              <ArrowDown size={14} />
            </button>
            {blank && (
              <button type="button" className="icon" title="Remove" aria-label="Remove" onClick={() => remove(index)}>
                <Trash2 size={14} />
              </button>
            )}
          </div>
        </div>
      ))}
      {blank && (
        <button type="button" className="add" onClick={() => onChange([...items, blank()])}>
          <Plus size={14} /> {addLabel}
        </button>
      )}
    </fieldset>
  );
}

type StringRowsProps = { label: string; items: string[]; onChange: (items: string[]) => void; addLabel?: string; multiline?: boolean };

/** A list of plain strings: one input (or text box) per line. */
export function StringRows({ label, items, onChange, addLabel, multiline = false }: StringRowsProps) {
  return (
    <Rows label={label} items={items} onChange={onChange} blank={() => ""} addLabel={addLabel}>
      {(item, change, index) =>
        multiline ? (
          <textarea rows={3} value={item} aria-label={`${label} ${index + 1}`} onChange={(event) => change(event.target.value)} />
        ) : (
          <input value={item} aria-label={`${label} ${index + 1}`} onChange={(event) => change(event.target.value)} />
        )
      }
    </Rows>
  );
}
