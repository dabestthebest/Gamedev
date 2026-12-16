import { expect, test } from 'vitest';
import { applyCommand } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';
import type { Record } from '#tools/sim/collectors.ts';
import { row } from '#tools/sim/measure.ts';
import collector from '#tools/sim/metrics/city.ts';
import { watchSnapshot } from '#tools/sim/watch-snapshot.ts';

test('WP-175-AC1 WP-175-AC2 WP-175-AC3 TEST-490 CITY-500: report capped amenity loss and distinguish zero from absent samples', () => {
  const { state, ctx, units } = makeState(['gAgBgC'], {
    units: { A: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  city.population = 3;
  state.civs[0]!.warWeariness = 500;
  const watch = [
    watchSnapshot(state, ctx, 0, 50, 0),
    watchSnapshot(state, ctx, 1, 50, 0),
    watchSnapshot(state, ctx, 0, 60, 0),
  ];
  const game = { majors: [], watch } as unknown as Record;
  expect(
    collector.collect(game, []).filter(({ metric }) => metric.includes('war weariness')),
  ).toEqual([
    row('T50 seat 0: amenities lost to war weariness', 1),
    row('T50 seat 1: amenities lost to war weariness', 0),
  ]);
  expect(
    collector
      .collect({ ...game, watch: [] }, [])
      .some(({ metric }) => metric.includes('war weariness')),
  ).toBe(false);
});
