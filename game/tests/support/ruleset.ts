import { readFileSync, readdirSync } from 'node:fs';
import type { AnySchemaObject } from 'ajv';
import { buildRuleset, RulesetError } from '#data/ruleset.ts';

function load(root: URL, prefix = ''): Record<string, unknown> {
  return Object.assign(
    {},
    ...readdirSync(new URL(prefix, root), { withFileTypes: true }).map((entry) => {
      const name = prefix + entry.name;
      return entry.isDirectory()
        ? load(root, name + '/')
        : {
            [name]: JSON.parse(readFileSync(new URL(name, root), 'utf8')) as unknown,
          };
    }),
  );
}

const raw = load(new URL('../fixtures/ruleset/', import.meta.url));
delete raw['FROZEN.json'];
const schemas = load(new URL('../../data/schema/', import.meta.url)) as Record<
  string,
  AnySchemaObject
>;
delete schemas['common.schema.json'];
delete schemas['manifest.schema.json'];
const base = buildRuleset(raw, schemas);
const origins = new WeakMap([[base, raw]]);
export const testRuleset = () => base;

type Row = Record<string, unknown>;
const isRow = (value: unknown): value is Row =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

function merge(old: unknown, patch: unknown): unknown {
  if (!isRow(old) || !isRow(patch)) return structuredClone(patch);
  return {
    ...old,
    ...Object.fromEntries(
      Object.entries(patch).map(([key, value]) => [
        key,
        merge(Object.hasOwn(old, key) ? old[key] : undefined, value),
      ]),
    ),
  };
}

export function withRules(
  base: ReturnType<typeof testRuleset>,
  patch: Record<string, Record<string, Row>>,
) {
  const origin = origins.get(base);
  if (!origin) throw new RulesetError(['withRules requires a fixture ruleset']);
  const next = structuredClone(origin);
  const errors: string[] = [];
  for (const [file, edits] of Object.entries(patch)) {
    if (file === 'constants') {
      for (const [prefix, names] of Object.entries(edits)) {
        const source = next['constants/' + prefix.toLowerCase() + '.json'];
        for (const [name, value] of Object.entries(names)) {
          if (!isRow(source) || !Object.hasOwn(source, name))
            errors.push('Unknown constant ' + prefix + '.' + name);
          else source[name] = merge(source[name], { value });
        }
      }
      continue;
    }
    const rows = next[file];
    if (!Array.isArray(rows)) {
      errors.push('Unknown rules file ' + file);
      continue;
    }
    for (const [id, edit] of Object.entries(edits)) {
      const index = rows.findIndex((row: unknown) => isRow(row) && row.id === id);
      const updated = merge(index < 0 ? { id } : rows[index], edit);
      if (!isRow(updated) || updated.id !== id) errors.push('Cannot change ID ' + id);
      else if (index < 0) rows.push(updated);
      else rows[index] = updated;
    }
  }
  if (errors.length) throw new RulesetError(errors);
  const rules = buildRuleset(next, schemas);
  origins.set(rules, next);
  return rules;
}
