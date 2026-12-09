import { expect, test } from 'vitest';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { goldBalance } from '#rules/cities/treasury.ts';
import { processRound } from '#rules/turn/order.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

test('WP-052-AC1 AC2 AC3 CITY-740 CITY-750 CITY-760 CITY-770 CITY-780 CITY-790: debt consumes science and disbands the highest upkeep unit on the third shortfall', () => {
  const base = testRuleset();
  const rules = {
    ...base,
    records: { ...base.records, 'unit.warrior': { ...base.records['unit.warrior']!, upkeep: 30 } },
  };
  const { state, ctx, units } = makeState(['gAgBgC'], {
    rules,
    gold: { 0: 2 },
    units: {
      A: { owner: 0, type: 'unit.warrior' },
      B: { owner: 0, type: 'unit.warrior' },
      C: { owner: 0, type: 'unit.scout' },
    },
  });
  const run = () => {
    const scratch = { goldIncome: { 0: 15 }, science: { 0: 60 } };
    const events = processRound(state, ctx, SYSTEMS, { gold: ROUND_STEPS.gold }, scratch);
    return { science: scratch.science[0], events };
  };
  expect(goldBalance(state, ctx, 0, { goldIncome: { 0: 15 } }).total).toBe(-45);
  expect(run()).toMatchObject({
    science: 35,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'TreasuryShortfall', shortfall: 25 }),
    ]),
  });
  expect(state.civs[0]).toMatchObject({ gold: 0, deficitTurns: 1 });
  expect(run().science).toBe(15);
  expect(state.units[units.B!]).toBeDefined();
  expect(run().events).toContainEqual(
    expect.objectContaining({ type: 'UnitRemoved', unit: units.B, cause: 'deficit' }),
  );
  expect(state.units[units.A!]).toBeDefined();
  expect(state.units[units.C!]).toBeDefined();
  expect(goldBalance(state, ctx, state.civs.at(-1)!.id).total).toBe(0);
  expectInvariants(state, ctx);
});
