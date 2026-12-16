import { readdirSync, readFileSync } from 'node:fs';
import type { AnySchemaObject } from 'ajv';
import { buildRuleset, RulesetError } from '#data/ruleset.ts';
import { checkAuthoring } from './check-authoring.ts';

const rulesRoot = new URL('../data/rules/', import.meta.url);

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

function buildFromDiskSchemas(raw: Record<string, unknown>) {
  const schemas = readJson(new URL('../data/schema/', import.meta.url)) as Record<
    string,
    AnySchemaObject
  >;
  delete schemas['common.schema.json'];
  delete schemas['manifest.schema.json'];
  return buildRuleset(raw, schemas);
}

export function loadRuleset(edit?: (raw: Record<string, unknown>) => void) {
  const raw = readJson(rulesRoot);
  edit?.(raw);
  return buildFromDiskSchemas(raw);
}

export function validateShippedData(
  edit?: (raw: Record<string, unknown>, english: Record<string, unknown>) => void,
) {
  const raw = readJson(rulesRoot);
  const english = readJson(new URL('../data/i18n/en/', import.meta.url));
  edit?.(raw, english);
  const problems = checkAuthoring(raw, english);
  try {
    const rules = buildFromDiskSchemas(raw);
    if (!problems.length) return rules;
  } catch (error) {
    if (!(error instanceof RulesetError)) throw error;
    problems.push(...error.problems);
  }
  throw new RulesetError(problems);
}

if (import.meta.main) {
  try {
    const rules = validateShippedData();
    console.log(
      `Ruleset ${rules.version}: ${Object.keys(rules.records).length} records validated.`,
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
