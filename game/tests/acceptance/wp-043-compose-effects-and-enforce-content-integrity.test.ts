import { expect, test } from 'vitest';
import { buildRuleset } from '#data/ruleset.ts';
import { effectAppliers } from '#rules/effects/_generated/kinds.ts';
import { applyEffects, runItemGates } from '#rules/effects/apply.ts';
import { collectEffects } from '#rules/effects/collect.ts';
import type { ActiveEffect, EffectSourceKind } from '#rules/effects/types.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { createContext } from '#rules/engine/transaction.ts';
import { checkContentRecords, checkDocumentation } from '#tools/check-content.ts';

const state = Object.freeze({}) as GameState;
const ctx = createContext({});
const effect = (
  kind: string,
  amount: number,
  id: string,
  source: EffectSourceKind,
): ActiveEffect => ({
  effect: { kind, scope: 'civ', params: { amount }, when: [] },
  source: { kind: source, id, civ: 0, city: null },
});

test('WP-043-AC1 WP-043-AC2 WP-043-AC4 WP-043-AC6 ARCH-460 ARCH-465 ARCH-470 T19: sources are sorted and percentages are applied together', () => {
  const run = () => {
    const effects = collectEffects(
      state,
      ctx,
      { kind: 'civ', civ: 0 },
      {
        content: () => [effect('flat', 10, 'z', 'tech'), effect('percent', 20, 'z', 'tech')],
        providers: [() => [effect('flat', 5, 'x', 'system'), effect('percent', 30, 'x', 'system')]],
        testCondition: () => true,
      },
    );
    return applyEffects([25], effects, ({ effect: entry }) => ({
      kind: entry.kind === 'flat' ? 'flat' : 'percent',
      amount: Number(entry.params.amount),
    }));
  };
  expect(run().total).toBe(60);
  expect(run().parts.map((part) => part.source?.id)).toEqual([undefined, 'x', 'z', undefined]);
  expect(run()).toEqual(run());
  const item = { kind: 'unit', id: 'unit.trader' } as const;
  const refusal = {
    ok: false,
    reason: 'ERR_TRADE_TRADER_LIMIT',
    params: { owned: 1, max: 1 },
  } as const;
  expect(runItemGates([() => null, () => refusal], state, ctx, 1, item, 'queue')).toEqual(refusal);
  expect(runItemGates([() => 'blocked', () => refusal], state, ctx, 1, item, 'complete')).toBe(
    'blocked',
  );
});

test('WP-043-AC3 WP-043-AC5 ARCH-745 REG-400 REG-420: invalid records and unknown documentation IDs are reported', () => {
  const catalog = checkDocumentation({
    'content-registry.md': [
      '| `unit` | Units | `units.json` | per row |',
      '## 3. Data tables',
      '| ID | Name |',
      '|---|---|',
      '| `unit.warrior` | Warrior |',
    ].join('\n'),
    'units-combat.md': 'Unknown `unit.warior`; known `unit.warrior`.',
  });
  expect(catalog.problems).toEqual([
    'ERROR content units-combat.md:1: unit.warior: no documented ID row',
  ]);
  expect(checkContentRecords({ 'units.json': [{ id: 'unit.Warrior' }] }, catalog)).toEqual([
    'ERROR content data/rules/units.json: unit.Warrior: invalid id',
    'ERROR content data/rules: unit.warrior: missing record',
  ]);
  expect(checkContentRecords({ 'terrains.json': [{ id: 'unit.warrior' }] }, catalog)).toEqual([
    'ERROR content data/rules/terrains.json: unit.warrior: expected in units.json',
  ]);
});

test('WP-043-AC2 WP-043-AC5 ARCH-470: generated kind schemas validate and convert nested effects', () => {
  const schema = {
    type: 'array',
    items: {
      type: 'object',
      required: ['id', 'effects'],
      additionalProperties: false,
      properties: {
        id: { $ref: 'common.schema.json#/$defs/id' },
        effects: { type: 'array', items: { $ref: 'effect.schema.json' } },
      },
    },
  };
  const yieldEffect = {
    kind: 'yield.flat',
    scope: 'thisCity',
    params: { yield: 'food', amount: 1.2 },
    when: [],
  };
  const load = (effect: unknown) =>
    buildRuleset(
      {
        'manifest.json': { version: '0.1.0', files: ['buildings.json'] },
        'buildings.json': [{ id: 'bld.palace', effects: [effect] }],
      },
      { 'buildings.schema.json': schema },
    );
  expect(load(yieldEffect).records['bld.palace']?.effects).toEqual([
    { ...yieldEffect, params: { yield: 'food', amount: 12 } },
  ]);
  const [converted] = load(yieldEffect).records['bld.palace']?.effects as [
    { params: Parameters<(typeof effectAppliers)['yield.flat']>[0] },
  ];
  expect(effectAppliers['yield.flat'](converted.params, 'food')).toBe(12);
  expect(effectAppliers['yield.flat'](converted.params, 'production')).toBeNull();
  expect(() => load({ ...yieldEffect, kind: 'yield.unknown' })).toThrow('/effects/0/kind');
  expect(() => load({ ...yieldEffect, params: { amount: 1.2 } })).toThrow('/effects/0/params');
  expect(() => load({ ...yieldEffect, when: [{ kind: 'unknown.test', params: {} }] })).toThrow(
    '/effects/0/when/0',
  );
});
