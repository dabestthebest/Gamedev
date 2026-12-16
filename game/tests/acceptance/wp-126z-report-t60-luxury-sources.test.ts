import { expect, test } from 'vitest';
import { makeState } from '#tests/support/makeState.ts';
import type { Record } from '#tools/sim/collectors.ts';
import tiles from '#tools/sim/metrics/tile.ts';
import { row } from '#tools/sim/measure.ts';
import { watchSnapshot } from '#tools/sim/watch-snapshot.ts';

test('WP-126z-AC1 WP-126z-AC2 WP-126z-AC3 TEST-490 TILE-410: report active owned luxury copies per seat only at T60', () => {
  const { state, ctx } = makeState(['gAgBgCgDgEgF'], {
    owner: { A: 0, B: 0, C: 0, D: 0, E: 1, F: 0 },
    tiles: {
      A: { resource: 'res.silk', improvement: 'imp.plantation' },
      B: { resource: 'res.silk', improvement: 'imp.plantation' },
      C: { resource: 'res.silk', improvement: 'imp.plantation', pillaged: true },
      D: { resource: 'res.silk' },
      E: { resource: 'res.silk', improvement: 'imp.plantation' },
      F: { resource: 'res.wheat', improvement: 'imp.farm' },
    },
  });
  const watch = [watchSnapshot(state, ctx, 0, 60, 0), watchSnapshot(state, ctx, 1, 59, 0)];
  const game = { majors: [{ civ: 0 }, { civ: 1 }], watch } as unknown as Record;
  expect(watch[1]?.luxurySources).toBeUndefined();
  expect(tiles.collect(game, [])).toEqual(
    expect.arrayContaining([
      row('Seat 0 T60: luxury sources', 2),
      row('Seat 1 T60: luxury sources', null),
    ]),
  );
});
