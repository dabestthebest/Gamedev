import { expect, test } from 'vitest';
import { summarizeGames } from '#tools/sim/summary.ts';

test('WP-126-AC2 TEST-460 TEST-470: censor missing Navigation on the last played turn', () => {
  const game = {
    outcome: 'timeout',
    turn: 31,
    majors: [],
    sieges: [],
    firstNavigation: null,
    firstWar: null,
    captures: [],
  } as unknown as Parameters<typeof summarizeGames>[0][number];
  expect(summarizeGames([game]).pacing.navigation.curve).toEqual([
    { turn: 30, atRisk: 1, events: 0, censored: 1, survival: '1.000' },
  ]);
});
