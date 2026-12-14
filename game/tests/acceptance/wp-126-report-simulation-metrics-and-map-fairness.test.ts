import { expect, test } from 'vitest';
import { loadCollectors } from '#tools/sim/collectors.ts';
import type { Record } from '#tools/sim/collectors.ts';
import { percentile, quartiles, survival, winShare } from '#tools/sim/statistics.ts';
import { summarizeGames } from '#tools/sim/summary.ts';

test('WP-126-AC2 WP-126-AC5 TEST-460: ranks, tied censoring, and exact win tails', () => {
  expect(quartiles([4, 1, 3, 2])).toEqual({ median: 2, q1: 1, q3: 3 });
  expect(percentile([4, 1, 3, 2], 99)).toBe(4);
  expect(percentile([], 99)).toBeNull();
  expect(
    survival([
      { turn: 80, event: true },
      { turn: 80, event: false },
    ]),
  ).toEqual({
    median: 80,
    curve: [{ turn: 80, atRisk: 2, events: 1, censored: 1, survival: '0.500' }],
  });
  expect(survival([{ turn: 80, event: false }]).median).toBeNull();
  expect(winShare(1, [2, 4])).toEqual({ expected: 0.75, ratio: 4 / 3, upper: 0.625, lower: 0.875 });
});

test('WP-126-AC1 WP-126-AC3 WP-126-AC4 WP-126-AC6 TEST-450 TEST-490 TEST-760: deterministic collector bands and informational seat rows', async () => {
  const game = {
    outcome: 'victory',
    turn: 160,
    firstVillage: 1,
    captures: [],
    firstNavigation: null,
    mainlandBCity: null,
    firstWar: null,
    idleSettlers: 0,
    sieges: [
      { length: 9, lost: 1 },
      { length: null, lost: 2 },
    ],
    majors: [0, 1].map((civ) => ({
      civ,
      siteValue: 100 + civ * 50,
      focus: [],
      samples: {},
      probes: [],
      metrics: {
        eras: [],
        policy20: null,
        landOut: null,
        shortfalls: [],
        turns: 160,
        debtDisbands: 0,
        emptyTurns: 0,
        cadenceTurns: 155,
        emptyStreak: 0,
      },
    })),
  } as unknown as Parameters<typeof summarizeGames>[0][number];
  const summary = summarizeGames([game]);
  expect(summarizeGames([game])).toEqual(summary);
  expect(summary.seats).toEqual({
    0: { siteValue: 100, firstVillageShare: 0 },
    1: { siteValue: 150, firstVillageShare: 1 },
  });
  expect(summary.behavior.sieges).toMatchObject({ successful: 1, total: 2, length: { median: 9 } });
  const collectors = await loadCollectors();
  const units = collectors.find(({ id }) => id === 'unit')!;
  expect(units.collect(game as Record, [], [])).toEqual([
    { metric: 'Median successful siege length', value: 9, band: '≤ 8 turns', warning: true },
  ]);
});
