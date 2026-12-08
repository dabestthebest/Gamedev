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
