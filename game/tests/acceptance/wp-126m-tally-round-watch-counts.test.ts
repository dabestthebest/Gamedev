import { expect, test } from 'vitest';
import { applyCommand } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';
import type { Record } from '#tools/sim/collectors.ts';
import city from '#tools/sim/metrics/city.ts';
import trade from '#tools/sim/metrics/trade.ts';
import { economicWatch } from '#tools/sim/watch-economy.ts';

test('WP-126m-AC1 WP-126m-AC2 WP-126m-AC3 TEST-490: round watches use round denominators', () => {
  const { state, ctx, units } = makeState(['gAgTg.'], {
    units: { A: { owner: 0, type: 'unit.settler' }, T: { owner: 0, type: 'unit.trader' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  const watch = economicWatch();
  state.civs[0]!.gold = 0;
  watch.round(state, ctx);
  watch.afterRound(state);
  delete state.units[units.T!];
  state.civs[0]!.gold = 10;
  watch.round(state, ctx);
  watch.afterRound(state);
  expect(watch.cityTurns.total).toBe(2);
  expect(watch.traderTurns).toEqual({ total: 1, idle: 1 });
  const game = {
    majors: [{ civ: 0, metrics: { shortfalls: [], debtDisbands: 0 } }],
    cityTurns: watch.cityTurns,
    traderTurns: watch.traderTurns,
    emptyTreasury: Object.fromEntries(watch.emptyTreasury),
  } as unknown as Record;
  expect(city.collect(game, [])).toContainEqual(
    expect.objectContaining({
      metric: 'Seat 0: zero-treasury turns',
      value: 1,
    }),
  );
  expect(trade.collect(game, [])).toContainEqual({
    metric: 'Idle Trader-turns (%)',
    value: 100,
    warning: true,
    band: '< 5',
  });
});
