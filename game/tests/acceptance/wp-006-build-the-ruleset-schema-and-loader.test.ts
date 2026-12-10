import { expect, test } from 'vitest';
import { buildRuleset } from '#data/ruleset.ts';
import techSchema from '#data-schema/techs.schema.json' with { type: 'json' };
import eraSchema from '#data-schema/eras.schema.json' with { type: 'json' };

const schemas = {
  'units.schema.json': {
    type: 'array',
    items: {
      type: 'object',
      additionalProperties: false,
      required: ['id', 'cost', 'moves', 'upgrade'],
      properties: {
        id: { $ref: 'common.schema.json#/$defs/id' },
        cost: { $ref: 'common.schema.json#/$defs/amount' },
        moves: { type: 'array', items: { $ref: 'common.schema.json#/$defs/moves' } },
        upgrade: {
          anyOf: [{ type: 'null' }, { type: 'string', idCategory: 'unit' }],
        },
      },
    },
  },
};
const unit = { id: 'unit.swordsman', cost: 20.1, moves: [2.25], upgrade: null };
const raw = (units: unknown[]) => ({
  'manifest.json': { version: '0.1.0', files: ['units.json'] },
  'units.json': units,
});

test('WP-006-AC1 WP-006-AC2 WP-006-AC4 ARCH-730 ARCH-740 ARCH-750 ARCH-770 REG-010: nested numbers convert without reordering records or mutating inputs', () => {
  const input = raw([unit, { ...unit, id: 'unit.archer', upgrade: 'unit.swordsman' }]);
  const rules = buildRuleset(input, schemas);
  expect(rules.records['unit.swordsman']).toEqual({ ...unit, cost: 201, moves: [9] });
  expect(rules.order.unit).toEqual(['unit.swordsman', 'unit.archer']);
  expect(Object.isFrozen(rules.records['unit.swordsman']?.moves)).toBe(true);
  expect(unit.moves).toEqual([2.25]);
  expect(buildRuleset(input, schemas).hash).toBe(rules.hash);
});

test('WP-006-AC3 WP-006-AC5 WP-006-AC6 ARCH-740 ARCH-750: invalid precision, unknown references and duplicate IDs fail', () => {
  expect(() => buildRuleset(raw([{ ...unit, cost: 1.11 }]), schemas)).toThrow('multiple of 0.1');
  expect(() => buildRuleset(raw([{ ...unit, upgrade: 'unit.warrior' }]), schemas)).toThrow(
    'unknown reference unit.warrior',
  );
  expect(() => buildRuleset(raw([unit, unit]), schemas)).toThrow('duplicate id unit.swordsman');
});

test('WP-006-AC3 ARCH-740: reused validators respect changes to a referenced schema with the same ID', () => {
  const input = raw([unit]);
  const reference = {
    $id: 'fixture-cost.schema.json',
    type: 'number',
    minimum: 20,
  };
  const units = structuredClone(schemas['units.schema.json']);
  units.items.properties.cost.$ref = reference.$id;
  const supplied = { 'units.schema.json': units, [reference.$id]: reference };
  const first = buildRuleset(input, supplied);
  expect(() =>
    buildRuleset(input, {
      ...supplied,
      [reference.$id]: { ...reference, minimum: 21 },
    }),
  ).toThrow('ERROR data/rules/units.json /0/cost: must be >= 21');
  expect(buildRuleset(input, structuredClone(supplied))).toEqual(first);
});

test('WP-006-AC2 WP-006-AC4 ARCH-740 ARCH-750: resolve schema-validated constants in nested arrays', () => {
  const constants = {
    'constants/units.json': {
      COST: { kind: 'amount', value: 30 },
      SPEED: { kind: 'moves', value: 2 },
    },
  };
  const schema = structuredClone(schemas['units.schema.json']);
  schema.items.properties.moves.items = { $ref: 'common.schema.json#/$defs/moves' };
  const costOrConstant = { anyOf: [schema.items.properties.cost, { type: 'string' }] };
  const movesOrConstant = {
    type: 'array',
    items: { anyOf: [schema.items.properties.moves.items, { type: 'string' }] },
  };
  const supplied = {
    'units.schema.json': {
      ...schema,
      items: {
        ...schema.items,
        properties: {
          ...schema.items.properties,
          cost: costOrConstant,
          moves: movesOrConstant,
        },
      },
    },
  };
  const input = {
    'manifest.json': { version: '0.1.0', files: ['units.json', 'constants/units.json'] },
    'units.json': [{ ...unit, cost: 'UNITS.COST', moves: ['UNITS.SPEED'] }],
    ...constants,
  };
  const loaded = buildRuleset(input, supplied);
  expect(loaded.constants.UNITS).toEqual({ COST: 300, SPEED: 8 });
  expect(loaded.records[unit.id]).toMatchObject({ cost: 300, moves: [8] });
  expect(() => buildRuleset({ ...input, 'constants/units.json': {} }, supplied)).toThrow(
    'unknown constant UNITS.COST',
  );
});

test('WP-006-AC5 REG-110 REG-120: shipped items match their unique unlocking technology and era', () => {
  const input = {
    'manifest.json': { version: '0.1.0', files: ['techs.json', 'eras.json', 'units.json'] },
    'techs.json': [
      {
        id: 'tech.iron_working',
        era: 'era.classical',
        col: 2,
        row: 1,
        prerequisites: [],
        cost: 50,
        unlocks: [unit.id],
      },
    ],
    'eras.json': [
      { id: 'era.ancient', eraIndex: 0 },
      { id: 'era.classical', eraIndex: 1 },
    ],
    'units.json': [{ ...unit, tech: 'tech.iron_working', era: 'era.classical', replaces: null }],
  };
  const unitSchema = schemas['units.schema.json'];
  const byFile = {
    'techs.schema.json': techSchema,
    'eras.schema.json': eraSchema,
    'units.schema.json': {
      ...unitSchema,
      items: {
        ...unitSchema.items,
        properties: {
          ...unitSchema.items.properties,
          tech: { anyOf: [{ type: 'null' }, { type: 'string', idCategory: 'tech' }] },
          era: { type: 'string', idCategory: 'era' },
          replaces: { anyOf: [{ type: 'null' }, { type: 'string', idCategory: 'unit' }] },
        },
      },
    },
  };
  expect(buildRuleset(input, byFile).records[unit.id]?.tech).toBe('tech.iron_working');
  const duplicate = { ...input['techs.json'][0]!, id: 'tech.bronze_working' };
  expect(() =>
    buildRuleset({ ...input, 'techs.json': [...input['techs.json'], duplicate] }, byFile),
  ).toThrow('already listed by tech.iron_working');
  const shipped = input['units.json'][0]!;
  expect(() =>
    buildRuleset({ ...input, 'units.json': [{ ...shipped, era: 'era.ancient' }] }, byFile),
  ).toThrow('must match tech.iron_working era era.classical');
  const replacement = { ...shipped, id: 'unit.unique_swordsman', tech: null, replaces: unit.id };
  expect(() => buildRuleset({ ...input, 'units.json': [shipped, replacement] }, byFile)).toThrow(
    'must match the item it replaces, unit.swordsman',
  );
});

test('WP-006-AC5 REG-130: belief-unlocked buildings use their prerequisite technology era', () => {
  const buildings = {
    type: 'array',
    items: {
      type: 'object',
      required: ['id', 'tech'],
      additionalProperties: false,
      properties: {
        id: { type: 'string' },
        tech: { anyOf: [{ type: 'string', idCategory: 'tech' }, { type: 'null' }] },
        belief: { type: 'string' },
        requires: { type: 'string', idCategory: 'bld' },
      },
    },
  };
  const rules = buildRuleset(
    {
      'manifest.json': { version: '0.1.0', files: ['buildings.json', 'techs.json', 'eras.json'] },
      'buildings.json': [
        { id: 'bld.wat', tech: null, belief: 'bel.wat', requires: 'bld.temple' },
        { id: 'bld.temple', tech: 'tech.drama_poetry' },
        { id: 'bld.palace', tech: null },
      ],
      'techs.json': [
        {
          id: 'tech.drama_poetry',
          era: 'era.classical',
          col: 3,
          row: 2,
          prerequisites: [],
          cost: 50,
          unlocks: ['bld.temple'],
        },
      ],
      'eras.json': [{ id: 'era.classical', eraIndex: 1 }],
    },
    {
      'buildings.schema.json': buildings,
      'techs.schema.json': techSchema,
      'eras.schema.json': eraSchema,
    },
  );
  expect(rules.records['bld.wat']?.era).toBe('era.classical');
  expect(rules.records['bld.temple']?.era).toBe('era.classical');
  expect(rules.records['bld.palace']?.era).toBe('era.ancient');
});
