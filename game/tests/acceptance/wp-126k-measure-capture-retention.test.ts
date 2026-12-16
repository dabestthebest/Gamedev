import { expect, test } from 'vitest';
import { applyCommand } from '#rules/api.ts';
import { captureRetention } from '#tools/sim/capture-retention.ts';
import type { Record } from '#tools/sim/collectors.ts';
import loy from '#tools/sim/metrics/loy.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-126k-AC1 WP-126k-AC2 WP-126k-AC3 TEST-490 LOY-210: only settled garrisoned captures get a 20-turn grade', () => {
  const { state, ctx, units } = makeState(['gAgBg.'], {
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 0, type: 'unit.warrior' },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  const { id: city, tile } = state.cities[state.civs[0]!.capital!]!;
  const transfer = {
    type: 'CityTransferred',
    city,
    from: 1,
    to: 0,
    how: 'captured',
    originalCapital: false,
    seq: 0,
    seenBy: [],
  } as const;
  const watch = captureRetention(ctx.rules);
  watch.event({ ...transfer, seenBy: [], turn: 5 });
  watch.round(state, 5);
  state.units[units.B!]!.tile = tile;
  watch.event({ ...transfer, seenBy: [], turn: 10 });
  watch.round(state, 10);
  watch.round(state, 29);
  expect(watch.results).toEqual([]);
  watch.round(state, 30);
  expect(watch.results).toEqual([{ civ: 0, held: true }]);

  watch.event({ ...transfer, seenBy: [], turn: 31 });
  watch.round(state, 31);
  watch.event({ ...transfer, seenBy: [], turn: 40, from: 0, to: 1, how: 'revolted' });
  watch.event({ ...transfer, seenBy: [], turn: 41 });
  watch.round(state, 41);
  watch.round(state, 51);
  expect(watch.results).toEqual([
    { civ: 0, held: true },
    { civ: 0, held: false },
  ]);
  expect(
    loy.collect(
      { majors: [{ civ: 0 }], retainedCaptures: watch.results } as unknown as Record,
      [],
      [],
      ctx.rules,
    ),
  ).toContainEqual({
    metric: 'Seat 0: garrisoned captures held after 20 turns (%)',
    value: 50,
    band: '≥ 80',
    warning: true,
  });
});
