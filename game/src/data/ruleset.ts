import Ajv2020 from 'ajv/dist/2020.js';
import type { AnySchemaObject, ErrorObject } from 'ajv';
import { cyrb128 } from '#core/hash.ts';
import common from '#data-schema/common.schema.json' with { type: 'json' };
import manifestSchema from '#data-schema/manifest.schema.json' with { type: 'json' };
import effectSchema from './_generated/effect-schema.ts';
import { constantBounds } from './constantBounds.ts';
import { difficultyEffects } from './difficulty.ts';
import type { DifficultyDef } from './difficulty.ts';

type RecordData = Record<string, unknown>;
type RecordGroup = Readonly<Record<string, Readonly<RecordData>>>;
type Schemas = Readonly<Record<string, AnySchemaObject>>;
type AiProfiles = {
  readonly leaders: Readonly<
    Record<
      string,
      Readonly<{
        civ: string;
        aiPersonality: Readonly<
          Record<'expansion' | 'aggression' | 'science' | 'builder' | 'loyalty', number>
        >;
        focusPref: Readonly<Record<'domination' | 'science' | 'culture', number>>;
      }>
    >
  >;
};
interface Manifest {
  version: string;
  files: string[];
}
export interface Ruleset {
  readonly version: string;
  readonly hash: string;
  readonly records: Readonly<Record<string, Readonly<RecordData>>>;
  readonly order: Readonly<Record<string, readonly string[]>>;
  readonly constants: Readonly<Record<string, Readonly<Record<string, number>>>>;
  readonly aiProfiles?: AiProfiles;
  readonly difficulties: Readonly<Partial<Record<DifficultyDef['id'], Readonly<DifficultyDef>>>>;
  readonly civs?: RecordGroup;
  readonly leaders?: RecordGroup;
  readonly palette?: readonly Readonly<{ primary: string; secondary: string }>[];
  readonly cityStates?: RecordGroup;
  readonly cityStateKinds?: RecordGroup;
  readonly quests?: RecordGroup;
  readonly attitudeModifiers?: RecordGroup;
  readonly promises?: RecordGroup;
  readonly casusBelli?: RecordGroup;
}

const cityStateGroups = ['cityStates', 'cityStateKinds', 'quests'] as const;
const diplomacyGroups = ['attitudeModifiers', 'promises', 'casusBelli'] as const;
const civGroups = ['civs', 'leaders'] as const;

function recordGroups(file: string) {
  if (file === 'civs.json') return civGroups;
  if (file === 'city-states.json') return cityStateGroups;
  if (file === 'diplomacy.json') return diplomacyGroups;
  return null;
}

export class RulesetError extends Error {
  readonly problems: readonly string[];
  constructor(problems: string[]) {
    super(problems.join('\n'));
    this.name = 'RulesetError';
    this.problems = problems;
  }
}

const isRecord = (value: unknown): value is RecordData =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const childPath = (path: string, field: string) =>
  path + '/' + field.replaceAll('~', '~0').replaceAll('/', '~1');
const idPattern = /^[a-z]+\.[a-z0-9_]+$/;
const constantRef = /^[A-Z][A-Z0-9_]*\.[A-Z][A-Z0-9_]*$/;

function frozen<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(frozen);
    Object.freeze(value);
  }
  return value;
}

function canonicalRaw(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonicalRaw).join(',') + ']';
  if (isRecord(value))
    return (
      '{' +
      Object.keys(value)
        .sort()
        .map((key) => JSON.stringify(key) + ':' + canonicalRaw(value[key]))
        .join(',') +
      '}'
    );
  if (
    value === null ||
    ['boolean', 'string'].includes(typeof value) ||
    (typeof value === 'number' && Number.isFinite(value))
  )
    return JSON.stringify(value);
  throw new TypeError('Expected JSON in raw ruleset');
}

export function canonicalRulesFile(file: string, data: unknown): string {
  if (!isRecord(data) || file === 'manifest.json' || file.startsWith('constants/'))
    return canonicalRaw(data);

  const groups = file === 'ai-profiles.json' ? ['leaders'] : recordGroups(file);
  const order = groups
    ? groups.map((group) => Object.keys(isRecord(data[group]) ? data[group] : {}))
    : Object.keys(data);
  return canonicalRaw({ data, order });
}

function schemaErrors(file: string, errors: ErrorObject[] | null | undefined): string[] {
  return (errors ?? []).map(
    ({ instancePath, message }) => `ERROR data/rules/${file} ${instancePath || '/'}: ${message}`,
  );
}

const constantsSchema: AnySchemaObject = {
  type: 'object',
  patternProperties: {
    '^[A-Z][A-Z0-9_]*$': {
      oneOf: ['amount', 'moves', 'int', 'pct'].map((kind) => ({
        type: 'object',
        required: ['kind', 'value'],
        additionalProperties: false,
        properties: { kind: { const: kind }, value: { $ref: 'common.schema.json#/$defs/' + kind } },
      })),
    },
  },
  additionalProperties: false,
};

function checkUnlocks(
  records: Readonly<Record<string, RecordData>>,
  order: Readonly<Record<string, string[]>>,
  sourceFiles: ReadonlyMap<string, string>,
  problems: string[],
) {
  const unlockedBy = new Map<string, string>();
  for (const tech of order.tech ?? []) {
    const unlocks = records[tech]?.unlocks;
    if (!Array.isArray(unlocks)) continue;
    for (const item of unlocks as string[]) {
      const previous = unlockedBy.get(item);
      if (previous !== undefined)
        problems.push(
          `ERROR data/rules/techs.json /${tech}/unlocks: ${item} already listed by ${previous}`,
        );
      else unlockedBy.set(item, tech);
    }
  }
  for (const [id, item] of Object.entries(records)) {
    if (item.tech !== null && typeof item.tech !== 'string') continue;
    const path = `ERROR data/rules/${sourceFiles.get(id)} /${id}`;
    const listed = unlockedBy.get(id);
    if (listed !== (item.tech ?? undefined)) {
      if (!listed) problems.push(`${path}/tech: add ${id} to ${item.tech}.unlocks in techs.json`);
      else
        problems.push(
          `${path}/tech: ${item.tech ?? 'null'} disagrees with ${listed}.unlocks in techs.json; make the links agree`,
        );
    }
    if (typeof item.tech === 'string' && typeof item.era === 'string') {
      const techEra = records[item.tech]?.era;
      if (typeof techEra === 'string' && item.era !== techEra)
        problems.push(`${path}/era: must match ${item.tech} era ${techEra}`);
    }
    if (typeof item.replaces === 'string' && records[item.replaces]?.tech !== item.tech)
      problems.push(`${path}/tech: must match the item it replaces, ${item.replaces}`);
  }
}

function checkPolicyRosters(
  records: Readonly<Record<string, RecordData>>,
  order: Readonly<Record<string, string[]>>,
  problems: string[],
) {
  const slots = ['opener', 'A', 'B', 'C', 'D'];
  for (const tree of order.ptree ?? []) {
    const roster = records[tree]?.policies;
    if (!Array.isArray(roster)) continue;
    for (const [index, id] of roster.entries()) {
      const policy = records[id as string];
      if (!policy) continue;
      const path = `ERROR data/rules/policies.json /${tree}/policies/${index}`;
      if (policy.tree !== tree) problems.push(`${path}: ${id} must belong to ${tree}`);
      if (policy.slot !== slots[index])
        problems.push(`${path}: ${id} must have slot ${slots[index]}`);
    }
  }
  for (const id of order.pol ?? []) {
    const tree = records[id]?.tree;
    if (typeof tree !== 'string') continue;
    const roster = records[tree]?.policies;
    if (Array.isArray(roster) && !roster.includes(id))
      problems.push(`ERROR data/rules/policies.json /${id}/tree: ${id} is not listed by ${tree}`);
  }
}

function deriveBuildingEras(records: Record<string, RecordData>, buildings: readonly string[]) {
  for (const id of buildings) {
    const row = records[id]!;
    if (row.era !== undefined) continue;
    const prerequisite =
      typeof row.belief === 'string' && typeof row.requires === 'string'
        ? records[row.requires]
        : row;
    if (typeof prerequisite?.tech === 'string') {
      const era = records[prerequisite.tech]?.era;
      if (typeof era === 'string') row.era = era;
    } else if (prerequisite?.tech === null) row.era = 'era.ancient';
  }
}

function compileSchemas(schemas: Schemas, names: readonly string[]) {
  const ajv = new Ajv2020({
    strict: true,
    allErrors: true,
    multipleOfPrecision: 10,
    inlineRefs: false,
  });
  ajv.addKeyword({
    keyword: 'idCategory',
    schemaType: 'string',
    type: 'string',
    validate: (category: string, id: string) => idPattern.test(id) && id.startsWith(category + '.'),
  });
  ajv.addSchema(common);
  ajv.addSchema(effectSchema);
  for (const file of names) ajv.addSchema(schemas[file]!, file);
  return {
    ajv,
    schemas,
    validateManifest: ajv.compile<Manifest>(manifestSchema),
    convertConstants: ajv.compile(constantsSchema),
    alternativesBySchema: new WeakMap<
      AnySchemaObject,
      WeakMap<AnySchemaObject, AnySchemaObject[]>
    >(),
  };
}

const schemaCompilers = new Map<string, ReturnType<typeof compileSchemas>>();

function schemaCompiler(schemas: Schemas) {
  const names = Object.keys(schemas).sort();
  let cacheable = true;
  const key = JSON.stringify(
    names.map((name) => [name, schemas[name]]),
    (_key, value: unknown) => {
      if (
        typeof value === 'undefined' ||
        typeof value === 'function' ||
        typeof value === 'symbol' ||
        typeof value === 'bigint' ||
        (typeof value === 'number' && !Number.isFinite(value))
      ) {
        cacheable = false;
        return null;
      }
      return value;
    },
  );
  if (!cacheable) return compileSchemas(schemas, names);
  const cached = schemaCompilers.get(key);
  if (cached) return cached;
  const snapshot = Object.fromEntries(JSON.parse(key) as [string, AnySchemaObject][]);
  const compiler = compileSchemas(snapshot, names);
  schemaCompilers.set(key, compiler);
  return compiler;
}

export function buildRuleset(raw: Readonly<RecordData>, inputSchemas: Schemas = {}): Ruleset {
  const { ajv, schemas, validateManifest, convertConstants, alternativesBySchema } =
    schemaCompiler(inputSchemas);
  const manifest = raw['manifest.json'];
  if (!validateManifest(manifest))
    throw new RulesetError(schemaErrors('manifest.json', validateManifest.errors));
  const problems: string[] = [];
  const records: Record<string, RecordData> = Object.create(null);
  const sourceFiles = new Map<string, string>();
  const order: Record<string, string[]> = Object.create(null);
  const constants: Record<string, Record<string, number>> = Object.create(null);
  const rawConstants = new Map<string, { kind: string; value: number }>();
  let aiProfiles: AiProfiles | undefined;
  const difficulties: Partial<Record<DifficultyDef['id'], DifficultyDef>> = {};
  let palette: Ruleset['palette'];
  const grouped: Partial<
    Record<
      | (typeof cityStateGroups)[number]
      | (typeof diplomacyGroups)[number]
      | (typeof civGroups)[number],
      RecordGroup
    >
  > = {};
  const references: { id: string; path: string }[] = [];
  const convert = (value: number, kind: string, path: string) => {
    const result = Math.round(value * (kind === 'amount' ? 10 : kind === 'moves' ? 4 : 1));
    if (!Number.isSafeInteger(result)) problems.push(path + ': exceeds safe integer range');
    return result || 0;
  };
  for (const file of manifest.files.filter((name) => name.startsWith('constants/'))) {
    const source = raw[file];
    if (!convertConstants(source)) {
      problems.push(...schemaErrors(file, convertConstants.errors));
      continue;
    }
    const namespace = file.slice(10, -5).toUpperCase();
    const values: Record<string, number> = Object.create(null);
    for (const [name, cell] of Object.entries(
      source as Record<string, { kind: string; value: number }>,
    )) {
      const path = `ERROR data/rules/${file} /${name}/value`;
      const bounds = constantBounds[namespace]?.[name];
      if (bounds) {
        const [minimum, maximum] = bounds;
        if (cell.value < minimum) problems.push(`${path}: must be >= ${minimum}`);
        if (maximum !== undefined && cell.value > maximum)
          problems.push(`${path}: must be <= ${maximum}`);
      }
      rawConstants.set(namespace + '.' + name, cell);
      values[name] = convert(cell.value, cell.kind, path);
    }
    if (namespace === 'WORLD' && values.CAMP_CAP_MIN! > values.CAMP_CAP_MAX!)
      problems.push(`ERROR data/rules/${file} /CAMP_CAP_MAX/value: must be >= CAMP_CAP_MIN`);
    constants[namespace] = values;
  }

  function resolveEffectConstants(value: unknown, path: string, inParams = false): unknown {
    if (inParams && typeof value === 'string' && constantRef.test(value)) {
      const number = rawConstants.get(value)?.value;
      if (number === undefined) problems.push(path + ': unknown constant ' + value);
      return number ?? value;
    }
    if (Array.isArray(value))
      return value.map((item, index) =>
        resolveEffectConstants(item, childPath(path, String(index)), inParams),
      );
    if (isRecord(value))
      return Object.fromEntries(
        Object.entries(value).map(([key, item]) => [
          key,
          resolveEffectConstants(
            item,
            childPath(path, key),
            inParams || (key === 'params' && typeof value.kind === 'string'),
          ),
        ]),
      );
    return value;
  }

  function resolveSchema(ref: string, base: AnySchemaObject): AnySchemaObject | undefined {
    const [name, pointer] = ref.split('#');
    let target: unknown =
      name === 'common.schema.json'
        ? common
        : name === 'effect.schema.json'
          ? effectSchema
          : name
            ? schemas[name]
            : base;
    if (pointer)
      for (const key of pointer.slice(1).split('/'))
        target = isRecord(target)
          ? target[key.replaceAll('~1', '/').replaceAll('~0', '~')]
          : undefined;
    return isRecord(target) ? target : undefined;
  }

  function walk(
    value: unknown,
    schema: AnySchemaObject,
    base: AnySchemaObject,
    path: string,
  ): unknown {
    if (typeof schema.$ref === 'string') {
      const ref = schema.$ref;
      const next = resolveSchema(ref, base);
      if (ref.startsWith('common.schema.json#/$defs/') && typeof value === 'number')
        return convert(value, ref.split('/').at(-1)!, path);
      if (next)
        return walk(
          value,
          next,
          ref.startsWith('#') ? base : (resolveSchema(ref.split('#')[0]!, base) ?? base),
          path,
        );
    }
    if (Array.isArray(schema.oneOf) || Array.isArray(schema.anyOf)) {
      const alternatives = (schema.oneOf ?? schema.anyOf) as AnySchemaObject[];
      let byBase = alternativesBySchema.get(schema);
      if (!byBase) {
        byBase = new WeakMap();
        alternativesBySchema.set(schema, byBase);
      }
      let candidates = byBase.get(base);
      if (!candidates) {
        candidates = alternatives.map((entry) => ({
          ...entry,
          ...(base.$defs ? { $defs: base.$defs } : {}),
        }));
        byBase.set(base, candidates);
      }
      const selected = candidates.findIndex((entry) => ajv.validate(entry, value));
      if (selected !== -1) {
        const alternative = alternatives[selected]!;
        return walk(
          value,
          schema.properties
            ? { ...alternative, properties: { ...schema.properties, ...alternative.properties } }
            : alternative,
          base,
          path,
        );
      }
    }
    if (typeof value === 'string' && typeof schema.idCategory === 'string')
      references.push({ id: value, path });
    if (typeof value === 'string' && constantRef.test(value)) {
      const [namespace, name] = value.split('.');
      const constant = constants[namespace!]?.[name!];
      if (constant === undefined) problems.push(path + ': unknown constant ' + value);
      return constant;
    }
    if (Array.isArray(value))
      return value.map((item, index) =>
        walk(
          item,
          schema.prefixItems?.[index] ?? schema.items ?? {},
          base,
          childPath(path, String(index)),
        ),
      );
    if (isRecord(value))
      return Object.fromEntries(
        Object.entries(value).map(([key, item]) => [
          key,
          walk(
            item,
            schema.properties?.[key] ?? schema.additionalProperties ?? {},
            base,
            childPath(path, key),
          ),
        ]),
      );
    return value;
  }

  for (const file of manifest.files) {
    if (file.startsWith('constants/')) continue;
    const schemaName = file.replace(/\.json$/, '.schema.json');
    const schema = schemas[schemaName];
    if (!schema) {
      problems.push(`ERROR data/rules/${file} /: missing schema`);
      continue;
    }
    const path = `ERROR data/rules/${file} `;
    const data = resolveEffectConstants(raw[file], path);
    const validate = ajv.getSchema(schemaName)!;
    if (!validate(data)) {
      problems.push(...schemaErrors(file, validate.errors));
      continue;
    }
    const converted = walk(data, schema, schema, path);
    if (file === 'ai-profiles.json') {
      aiProfiles = { leaders: (converted as AiProfiles).leaders };
      continue;
    }
    const groupNames = recordGroups(file);
    const groups = groupNames && isRecord(converted) ? converted : null;
    if (file === 'civs.json') palette = groups?.palette as Ruleset['palette'];
    const groupedRows: unknown[] = [];
    if (groups && groupNames) {
      for (const group of groupNames) {
        const entries = groups[group];
        if (!isRecord(entries)) continue;
        grouped[group] = entries as RecordGroup;
        if (group === 'cityStateKinds') continue;
        for (const [key, row] of Object.entries(entries)) {
          groupedRows.push(row);
          if (!isRecord(row) || row.id !== key)
            problems.push(`ERROR data/rules/${file} /${group}/${key}: id must match its key`);
          if (
            group === 'attitudeModifiers' &&
            isRecord(row) &&
            row.holdTurns === 'DENOUNCE_TURNS'
          ) {
            const turns = constants.DIP?.DENOUNCE_TURNS;
            if (turns === undefined)
              problems.push(
                `ERROR data/rules/${file} /${group}/${key}/holdTurns: missing constant DIP.DENOUNCE_TURNS`,
              );
            else row.holdTurns = turns;
          }
          if (
            group === 'casusBelli' &&
            isRecord(row) &&
            typeof row.declarationGrievance === 'string' &&
            !Object.hasOwn(constants.DIP ?? {}, row.declarationGrievance)
          )
            problems.push(
              `ERROR data/rules/${file} /${group}/${key}/declarationGrievance: missing constant DIP.${row.declarationGrievance}`,
            );
          if (
            group === 'cityStates' &&
            isRecord(row) &&
            typeof row.type === 'string' &&
            (!isRecord(groups.cityStateKinds) || !Object.hasOwn(groups.cityStateKinds, row.type))
          )
            problems.push(
              `ERROR data/rules/${file} /${group}/${key}/type: unknown kind ${row.type}`,
            );
        }
      }
    }
    const rows = groups
      ? groupedRows
      : Array.isArray(converted)
        ? converted
        : isRecord(converted)
          ? Object.values(converted)
          : [];
    for (const row of rows) {
      if (!isRecord(row) || typeof row.id !== 'string' || !idPattern.test(row.id)) {
        problems.push(`ERROR data/rules/${file} /: invalid or missing id`);
        continue;
      }
      if (Object.hasOwn(records, row.id)) {
        problems.push(`ERROR data/rules/${file} /: duplicate id ${row.id}`);
        continue;
      }
      if (file === 'projects.json' && row.kind === 'victory' && row.victory === 'science') {
        const cell = rawConstants.get('VIC.SPACE_COMPONENT_COST');
        const cost = constants.VIC?.SPACE_COMPONENT_COST;
        if (cell === undefined || cost === undefined)
          problems.push(
            `ERROR ruleset /${row.id}/baseCost: missing constant VIC.SPACE_COMPONENT_COST`,
          );
        else if (cell.kind !== 'amount' || !(cost > 0))
          problems.push(
            `ERROR ruleset /${row.id}/baseCost: VIC.SPACE_COMPONENT_COST must be a positive amount`,
          );
        else row.baseCost = cost;
      }
      if (file === 'difficulties.json') {
        const authored = row as unknown as Omit<DifficultyDef, 'effects'>;
        const effectful = { ...authored, effects: difficultyEffects(authored) };
        difficulties[authored.id] = effectful;
        records[row.id] = effectful;
      } else records[row.id] = row;
      sourceFiles.set(row.id, file);
      (order[row.id.split('.')[0]!] ??= []).push(row.id);
    }
  }
  for (const { id, path } of references)
    if (!Object.hasOwn(records, id)) problems.push(path + ': unknown reference ' + id);
  for (const [id, civ] of Object.entries(grouped.civs ?? {}))
    if (typeof civ.leader !== 'string' || grouped.leaders?.[civ.leader]?.civ !== id)
      problems.push(
        `ERROR data/rules/civs.json /civs/${id}/leader: leader must link back to its civilization`,
      );
  checkUnlocks(records, order, sourceFiles, problems);
  checkPolicyRosters(records, order, problems);
  for (const id of order.person ?? []) {
    const grants = records[id]?.grants;
    if (!Array.isArray(grants)) continue;
    for (const [index, grant] of grants.entries()) {
      const eureka = isRecord(grant) ? grant.eureka : null;
      if (isRecord(eureka) && (eureka.tech === 'tech.education' || eureka.tech === 'tech.rocketry'))
        problems.push(
          `ERROR ruleset /${id}/grants/${index}/eureka: ${eureka.tech} has a Great Person trigger`,
        );
    }
  }
  deriveBuildingEras(records, order.bld ?? []);
  for (const file of Object.keys(raw).sort())
    if (file !== 'manifest.json' && !manifest.files.includes(file))
      problems.push(`ERROR data/rules/${file} /: not listed in manifest`);
  if (problems.length) throw new RulesetError(problems);
  const hash = cyrb128(canonicalRaw(raw))
    .map((word) => word.toString(16).padStart(8, '0'))
    .join('');
  return frozen({
    version: manifest.version,
    hash,
    constants,
    records,
    order,
    ...(aiProfiles && { aiProfiles }),
    difficulties,
    ...(palette && { palette }),
    ...grouped,
  });
}
