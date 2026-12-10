import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { conditionEvaluators, effectAppliers } from '#rules/effects/_generated/kinds.ts';
import { transact } from '#rules/engine/transaction.ts';
import { transferUnit } from '#rules/engine/units.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-105a-AC1 ARCH-450: a levy transfer preserves the original unit and emits UnitCreated', () => {
  const { state, ctx, units } = makeState(['gAgB'], {
    units: { A: { owner: 0, type: 'unit.warrior', hp: 73, xp: 15, moves: 5 } },
  });
  const unit = state.units[units.A!]!;
  unit.order = { kind: 'fortify' };
  const events = transact(
    state,
    ctx,
    SYSTEMS,
    (active) => transferUnit(state, active, unit, 1, 'levy'),
    { logged: new Set(), depthMax: 16, deliver: true },
  );
  expect(state.units[unit.id]).toMatchObject({ owner: 1, hp: 73, xp: 15, moves: 5, order: null });
  expect(events).toContainEqual(
    expect.objectContaining({ type: 'UnitCreated', owner: 1, cause: 'levy', unit: unit.id }),
  );
});

test('WP-105a-AC2 ARCH-470: city-state effect contracts check context and cap the count modifier', () => {
  expect(conditionEvaluators['civ.noMajorWar'](true)).toBe(false);
  expect(conditionEvaluators['civ.eraAtLeast'](4, 4)).toBe(true);
  expect(conditionEvaluators['civ.eraAtLeast'](3, 4)).toBe(false);
  expect(conditionEvaluators['tile.terrain']('ter.grassland', 'ter.coast')).toBe(false);
  expect(effectAppliers['yield.pctPerCount'](3, 30, 11)).toBe(30);
  expect(effectAppliers['yield.pctPerCount'](3, 0, 11)).toBe(33);
});

test('WP-105a-AC3 ARCH-450: capture retains the UnitCaptured event', () => {
  const { state, ctx, units } = makeState(['gAgB'], {
    units: { A: { owner: 0, type: 'unit.builder' } },
  });
  const unit = state.units[units.A!]!;
  const events = transact(
    state,
    ctx,
    SYSTEMS,
    (active) => transferUnit(state, active, unit, 1, 'capture'),
    { logged: new Set(), depthMax: 16, deliver: true },
  );
  expect(events).toContainEqual(
    expect.objectContaining({ type: 'UnitCaptured', unit: unit.id, from: 0, to: 1 }),
  );
  expect(events.some(({ type }) => type === 'UnitCreated')).toBe(false);
});
