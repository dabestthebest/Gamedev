import { readdirSync, readFileSync } from 'node:fs';
import type { AnySchemaObject } from 'ajv';
import { buildRuleset } from '#data/ruleset.ts';

export function readJson(root: URL): Record<string, unknown> {
  const files: Record<string, unknown> = Object.create(null);
  function scan(prefix: string) {
    for (const entry of readdirSync(new URL(prefix, root), { withFileTypes: true }).sort((a, b) =>
      a.name < b.name ? -1 : Number(a.name > b.name),
    )) {
      const name = prefix + entry.name;
      if (entry.isDirectory()) scan(name + '/');
      else if (entry.isFile() && name.endsWith('.json')) {
        files[name] = JSON.parse(readFileSync(new URL(name, root), 'utf8')) as unknown;
      }
    }
  }
  scan('');
  return files;
}

export function loadRuleset(edit?: (raw: Record<string, unknown>) => void) {
  const raw = readJson(new URL('../data/rules/', import.meta.url));
  edit?.(raw);
  const schemas = readJson(new URL('../data/schema/', import.meta.url)) as Record<
    string,
    AnySchemaObject
  >;
  delete schemas['common.schema.json'];
  delete schemas['manifest.schema.json'];
  return buildRuleset(raw, schemas);
}

if (import.meta.main) {
  try {
    const rules = loadRuleset();
    console.log(
      `Ruleset ${rules.version}: ${Object.keys(rules.records).length} records validated.`,
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
