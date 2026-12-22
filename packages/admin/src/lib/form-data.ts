import type { Field } from './fields.js';

/** Form values as rendered and echoed back: input text, or a checkbox's state. */
export type FormValues = Record<string, string | boolean>;

export const keyInput = '$key';

/**
 * Reads the submitted fields into schema input and the raw values to re-render. Unknown inputs
 * are ignored. Unparsable numbers stay strings so the schema reports them.
 */
export function readForm(
  fields: readonly Field[],
  data: FormData,
): { input: Record<string, unknown>; values: FormValues } {
  const input: Record<string, unknown> = {};
  const values: FormValues = {};
  for (const field of fields) {
    if (field.kind === 'boolean') {
      values[field.name] = input[field.name] = data.has(field.name);
      continue;
    }
    const raw = data.get(field.name);
    const text = typeof raw === 'string' ? raw : '';
    values[field.name] = text;
    if (text === '') {
      if (field.required && (field.kind === 'text' || field.kind === 'textarea')) {
        input[field.name] = '';
      }
      continue;
    }
    if (field.kind === 'number') {
      const parsed = Number(text.trim());
      input[field.name] = Number.isFinite(parsed) ? parsed : text;
    } else {
      input[field.name] = text;
    }
  }
  return { input, values };
}

/** The submitted document key, or `undefined` when empty. */
export function readKey(data: FormData): string | undefined {
  const raw = data.get(keyInput);
  return typeof raw === 'string' && raw !== '' ? raw : undefined;
}

/** A stored value as form text, or the field's default when absent. */
export function toFormValues(fields: readonly Field[], data: Record<string, unknown>): FormValues {
  const values: FormValues = {};
  for (const field of fields) {
    const value = field.name in data ? data[field.name] : field.default;
    values[field.name] =
      field.kind === 'boolean'
        ? value === true
        : typeof value === 'string' || typeof value === 'number'
          ? String(value)
          : '';
  }
  return values;
}
