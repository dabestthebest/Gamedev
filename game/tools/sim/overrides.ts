import { RulesetError } from '#data/ruleset.ts';
import { InvalidOption } from './options.ts';

type Row = Record<string, unknown>;
const isRow = (value: unknown): value is Row =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

function merge(base: unknown, edit: unknown): unknown {
  if (!isRow(base) || !isRow(edit)) return edit;
  return {
    ...base,
    ...Object.fromEntries(
      Object.entries(edit).map(([key, value]) => [
        key,
        merge(Object.hasOwn(base, key) ? base[key] : undefined, value),
      ]),
    ),
  };
}

export function applyOverrides(raw: Row, patch: unknown) {
  const errors: string[] = [];
  if (!isRow(patch)) throw new RulesetError(['Expected a ruleset patch object']);
  for (const [file, edits] of Object.entries(patch)) {
    if (!isRow(edits)) {
      errors.push('Invalid patch file ' + file);
      continue;
    }
    for (const [id, edit] of Object.entries(edits)) {
      if (file === 'constants') {
        const source = raw['constants/' + id.toLowerCase() + '.json'];
        if (!isRow(edit)) {
          errors.push('Invalid constant patch ' + id);
          continue;
        }
        for (const [name, value] of Object.entries(edit)) {
          if (!isRow(source) || !Object.hasOwn(source, name))
            errors.push('Unknown constant ' + id + '.' + name);
          else source[name] = merge(source[name], { value });
        }
      } else {
        const rows = raw[file];
        if (!Array.isArray(rows)) {
          errors.push('Unknown rules file ' + file);
          continue;
        }
        const index = rows.findIndex((row: unknown) => isRow(row) && row.id === id);
        const row = merge(index < 0 ? { id } : rows[index], edit);
        if (!isRow(row) || row.id !== id) errors.push('Cannot change ID ' + id);
        else if (index < 0) rows.push(row);
        else rows[index] = row;
      }
    }
  }
  if (errors.length) throw new RulesetError(errors);
}

export function constantOverrides(args: readonly string[]) {
  const constants: Record<string, Record<string, unknown>> = {};
  for (const arg of args) {
    const matched = /^([A-Z]+)\.([A-Z0-9_]+)=(.+)$/.exec(arg);
    if (!matched) throw new InvalidOption('--set');
    try {
      (constants[matched[1]!] ??= {})[matched[2]!] = JSON.parse(matched[3]!) as unknown;
    } catch {
      throw new InvalidOption('--set');
    }
  }
  return { constants };
}
