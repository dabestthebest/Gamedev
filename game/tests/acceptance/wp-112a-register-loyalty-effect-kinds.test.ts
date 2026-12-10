import { expect, test } from 'vitest';
import { applyCommand } from '#rules/api.ts';
import { conditionEvaluators, effectAppliers } from '#rules/effects/_generated/kinds.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-112a-AC1 LOY-210 LOY-250: registered loyalty conditions', () => {
  const { state, ctx, units } = makeState(['gAgB'], {
    units: { A: { owner: 0, type: 'unit.settler' }, B: { owner: 0, type: 'unit.warrior' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  const city = Object.values(state.cities)[0]!;
  expect(conditionEvaluators['city.acquired'](city.acquired, ['founded'])).toBe(true);
  expect(conditionEvaluators['city.acquired'](city.acquired, ['captured'])).toBe(false);
  expect(conditionEvaluators['city.garrisoned'](state, ctx.rules, city)).toBe(false);
  state.units[units.B!]!.tile = city.tile;
  expect(conditionEvaluators['city.garrisoned'](state, ctx.rules, city)).toBe(true);
});

test('WP-112a-AC3 LOY-120 LOY-220 LOY-250: registered loyalty effects', () => {
  expect(effectAppliers['loyalty.flat']({ amount: 20 })).toBe(20);
  expect(effectAppliers['loyalty.pressurePct']({ pct: -50 })).toBe(-50);
  expect(effectAppliers['loyalty.occupationImmune']()).toBe(true);
});

test('WP-112a-AC2 LOY-210: a foreign land unit does not garrison a city', () => {
  const { state, ctx, units } = makeState(['gAgB'], {
    units: { A: { owner: 0, type: 'unit.settler' }, B: { owner: 1, type: 'unit.warrior' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  const city = Object.values(state.cities)[0]!;
  state.units[units.B!]!.tile = city.tile;
  expect(conditionEvaluators['city.garrisoned'](state, ctx.rules, city)).toBe(false);
});

test('WP-112a-AC4 ARCH-760 LOY-140 LOY-260: loyalty constants use canonical units', () => {
  const { ctx } = makeState(['g.']);
  expect(ctx.rules.constants.LOY).toMatchObject({
    LOYALTY_PRESSURE_OFFSET: 5,
    LOYALTY_PRESSURE_CAP: 10,
    LOYALTY_MAX: 1000,
    LOYALTY_OCCUPATION: -50,
  });
  expect(ctx.rules.constants.GP!.GP_LOYALTY_RANGE).toBe(6);
});
