import { expect, test } from 'vitest';
import { buildRuleset } from '#data/ruleset.ts';
import { effectAppliers } from '#rules/effects/_generated/kinds.ts';
import { applyEffects, runItemGates } from '#rules/effects/apply.ts';
import { collectEffects } from '#rules/effects/collect.ts';
import type { ActiveEffect, EffectSourceKind } from '#rules/effects/types.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { createContext } from '#rules/engine/transaction.ts';
import {
  checkContentRecords,
  checkDocumentation,
  contentRows,
  readContentInputs,
} from '#tools/check-content.ts';
import { applyCommand, hashState, legalCommands } from '#rules/api.ts';
import { dispatch, expectInvariants, makeState } from '#tests/support/makeState.ts';
import { testRuleset, withRules } from '#tests/support/ruleset.ts';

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

test('WP-043-AC3 ARCH-745 review f4dd_0001: content checks read the three diplomacy map keys', () => {
  const { catalog, files } = readContentInputs();
  const name = 'diplomacy.json';
  const required = new Set([
    'attitude.years_of_peace',
    'promise.stop_converting',
    'casus.justified',
  ]);
  expect(checkContentRecords({ [name]: files[name]! }, catalog, required)).toEqual([]);

  const rows = contentRows(name, {
    attitudeModifiers: { 'attitude.not_documented': { id: 'attitude.years_of_peace' } },
    promises: { 'promise.stop_converting': { id: 'promise.stop_converting' } },
    casusBelli: { 'casus.justified': { id: 'casus.justified' } },
  });
  expect(checkContentRecords({ [name]: rows! }, catalog, required)).toEqual([
    'ERROR content data/rules/diplomacy.json: attitude.not_documented: no documented ID row',
    'ERROR content data/rules: attitude.years_of_peace: missing record',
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

test('WP-043-AC3 ARCH-470 TILE-610: Builder charge effects use whole charges and match the unit type', () => {
  const effect = {
    kind: 'charges.flat',
    scope: 'civ',
    params: { unitType: 'unit.builder', amount: 1 },
    when: [],
  };
  const load = (amount: number) =>
    withRules(testRuleset(), {
      'buildings.json': {
        'bld.palace': { effects: [{ ...effect, params: { ...effect.params, amount } }] },
      },
    });
  expect(load(1).records['bld.palace']?.effects).toEqual([effect]);
  expect(() => load(0.5)).toThrow('/effects/0/params/amount');
  expect(
    effectAppliers['charges.flat']({ unitType: 'unit.builder', amount: 1 }, 'unit.builder'),
  ).toBe(1);
  expect(
    effectAppliers['charges.flat']({ unitType: 'unit.builder', amount: 1 }, 'unit.legion'),
  ).toBeNull();
});

test('WP-043-AC3 ARCH-470 TILE-450: resource copies are signed whole counts for a named resource', () => {
  const effect = {
    kind: 'resource.copy',
    scope: 'civ',
    params: { resource: 'res.silk', count: -1 },
    when: [],
  };
  const load = (count: number) =>
    withRules(testRuleset(), {
      'buildings.json': {
        'bld.palace': { effects: [{ ...effect, params: { resource: 'res.silk', count } }] },
      },
    });
  expect(load(-1).records['bld.palace']?.effects).toEqual([effect]);
  expect(() => load(0.5)).toThrow('/effects/0/params/count');
  expect(effectAppliers['resource.copy']({ resource: 'res.silk', count: -1 }, 'res.silk')).toBe(-1);
  expect(
    effectAppliers['resource.copy']({ resource: 'res.silk', count: 1 }, 'res.horses'),
  ).toBeNull();
});

test('WP-043-AC3 ARCH-470 UNIT-030: flat movement validates filters and converts MP to Q4', () => {
  const effect = { kind: 'moves.flat', scope: 'units', params: { amount: 1.25 }, when: [] };
  const load = (amount: number) =>
    withRules(testRuleset(), {
      'buildings.json': {
        'bld.palace': { effects: [{ ...effect, params: { amount, domain: 'naval' } }] },
      },
    });
  expect(load(1.25).records['bld.palace']?.effects).toEqual([
    { ...effect, params: { amount: 5, domain: 'naval' } },
  ]);
  expect(() => load(1.1)).toThrow('/effects/0/params/amount');
  const galley = {
    type: 'unit.galley',
    replaces: null,
    class: 'uclass.naval_melee',
    domain: 'naval',
    military: true,
  };
  expect(effectAppliers['moves.flat']({ amount: 5, domain: 'naval', military: true }, galley)).toBe(
    5,
  );
  expect(effectAppliers['moves.flat']({ amount: 5, classes: ['uclass.melee'] }, galley)).toBeNull();
});

test('WP-043-AC2 WP-043-AC6 ARCH-465 CITY-670 T19: production honors queue, purchase and completion gates', () => {
  const fixture = makeState(['gAg.g.g.g.'], {
    units: { A: { owner: 0, type: 'unit.settler' } },
  });
  dispatch(fixture, { type: 'FoundCity', civ: 0, unit: fixture.units.A! });
  const { state, ctx } = fixture;
  const city = Object.values(state.cities)[0]!;
  const item = { kind: 'unit', id: 'unit.warrior' } as const;
  const queue = { type: 'SetQueue', civ: 0, city: city.id, items: [item], repeat: false } as const;
  const refusal = {
    ok: false,
    reason: 'ERR_CITY_NOT_BUILDABLE',
    params: { city: city.id },
  } as const;
  let gated = true;
  ctx.itemGate = (_state, _ctx, _city, candidate, mode) =>
    !gated || candidate.kind !== item.kind || candidate.id !== item.id
      ? null
      : mode === 'complete'
        ? 'blocked'
        : refusal;
  const before = hashState(state);
  expect(applyCommand(state, { ...queue, items: [item] }, ctx)).toEqual(refusal);
  expect(
    applyCommand(
      state,
      { type: 'PurchaseItem', civ: 0, city: city.id, item, currency: 'gold' },
      ctx,
    ),
  ).toEqual(refusal);
  expect(legalCommands(state, 0, ctx)).not.toContainEqual(queue);
  expect(hashState(state)).toBe(before);
  gated = false;
  dispatch(fixture, { ...queue, items: [item] });
  state.cities[city.id]!.progress['unit:unit.warrior'] = ctx.rules.records[item.id]!.cost as number;
  gated = true;
  const round = () => {
    for (const civ of [0, 1, 2, 3])
      expect(dispatch(fixture, { type: 'EndTurn', civ, force: true }).ok).toBe(true);
  };
  round();
  expect(state.cities[city.id]!.queue).toEqual([item]);
  expect(Object.values(state.units)).toHaveLength(0);
  gated = false;
  round();
  expect(state.cities[city.id]!.queue).toEqual([]);
  expect(Object.values(state.units)).toHaveLength(1);
  expectInvariants(state, ctx);
});
