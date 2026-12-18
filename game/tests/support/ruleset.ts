import { readFileSync, readdirSync } from 'node:fs';
import type { AnySchemaObject } from 'ajv';
import type { DifficultyDef } from '#data/difficulty.ts';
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
type LegacyProfile = Pick<
  DifficultyDef,
  'warGraceTurn' | 'aiWarMotivation' | 'victoryDenialMax' | 'aiEnvoyKeep' | 'ratioHumanDivisorPct'
> & { aiTopChoices?: number };

export function buildFixtureRuleset(files: Record<string, unknown>) {
  const profiles = files['ai-profiles.json'] as
    { difficulties?: Record<DifficultyDef['id'], LegacyProfile> } | undefined;
  const legacy = profiles?.difficulties;
  if (!legacy || files['difficulties.json']) return buildRuleset(files, schemas);
  const profileSchema = schemas['ai-profiles.schema.json']!;
  const rules = buildRuleset(files, {
    ...schemas,
    'ai-profiles.schema.json': {
      ...profileSchema,
      properties: { ...profileSchema.properties, difficulties: { type: 'object' } },
    },
  });
  const difficulties: typeof rules.difficulties = Object.fromEntries(
    Object.entries(legacy).map(([id, profile]) => [
      id,
      Object.freeze({
        ...profile,
        id: id as DifficultyDef['id'],
        aiTopChoices: profile.aiTopChoices ?? 1,
        aiYieldPct: id === 'diff.chieftain' ? -20 : 0,
        aiGrowthPct: 0,
        humanBarbarianCs: 0,
        barbarianBorderTurn: id === 'diff.chieftain' ? 20 : 0,
        aiExtraStartUnits: Object.freeze([]),
        aiStartPromotions: 0,
        closeToVictoryPct: 100,
        hofPct: 100,
        effects: Object.freeze(
          id === 'diff.chieftain'
            ? [
                {
                  kind: 'production.pct',
                  scope: 'allCities' as const,
                  params: { class: 'wonder', pct: -20 },
                  when: [{ kind: 'owner.controller', params: { is: 'ai' } }],
                },
              ]
            : [],
        ),
      }),
    ]),
  );
  return Object.freeze({ ...rules, difficulties: Object.freeze(difficulties) });
}

const base = buildFixtureRuleset(raw);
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
  const rules = buildFixtureRuleset(next);
  origins.set(rules, next);
  return rules;
}
