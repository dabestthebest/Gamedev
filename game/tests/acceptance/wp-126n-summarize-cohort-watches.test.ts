import { expect, test } from 'vitest';
import type { Record } from '#tools/sim/collectors.ts';
import { row } from '#tools/sim/measure.ts';
import { beliefPickRates, princeVictoryTypes } from '#tools/sim/summary.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

test('WP-126n-AC1 WP-126n-AC2 WP-126n-AC3 TEST-490: cohort reports count observed games rather than averaging per-seat picks', () => {
  const game = (
    outcome: Record['outcome'],
    type: Record['type'],
    turn: number,
    picks: number | null,
    difficulty: NonNullable<Record['setup']>['difficulty'] = 'diff.prince',
  ) => ({
    outcome,
    type,
    turn,
    setup: { difficulty },
    collectors:
      picks === null
        ? []
        : [{ id: 'rel', doc: 'religion.md', rows: [row('bel.world_church: chosen', picks)] }],
  });
  const games = [
    game('victory', 'science', 170, 1),
    game('victory', 'culture', 178, 0),
    game('timeout', null, 251, 0),
    game('error', null, 30, 1),
    game('victory', 'science', 100, null, 'diff.emperor'),
  ];
  const rel = testRuleset().constants.REL!;
  expect(
    beliefPickRates(games, rel.BELIEF_PICK_RATE_MIN_PCT, rel.BELIEF_PICK_RATE_MAX_PCT),
  ).toEqual([
    {
      metric: 'bel.world_church: games chosen (%)',
      value: 100 / 3,
      games: 3,
      band: '2–40',
      warning: false,
    },
  ]);
  expect(beliefPickRates(games.slice(0, 1), 2, 40)[0]?.warning).toBe(true);
  expect(princeVictoryTypes(games)).toMatchObject([
    { type: 'science', share: 50, count: 1, median: 170 },
    { type: 'culture', share: 50, count: 1, median: 178 },
    { type: 'domination', share: 0, count: 0, median: null },
  ]);
});
