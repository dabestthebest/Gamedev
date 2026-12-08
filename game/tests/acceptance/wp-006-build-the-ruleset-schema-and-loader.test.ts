import { expect, test } from 'vitest';
import { buildRuleset } from '#data/ruleset.ts';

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
