import { expect, test } from 'vitest';
import type { GameEvent } from '#rules/api.ts';
import { testRuleset } from '#tests/support/ruleset.ts';
import type { Record } from '#tools/sim/collectors.ts';
import policies from '#tools/sim/metrics/pol.ts';
import { row } from '#tools/sim/measure.ts';
import { policyCohortWatches } from '#tools/sim/summary.ts';

function sample(cities: number, turn: number, free: boolean, focus = 'culture') {
  const rules = testRuleset();
  const meta = { seenBy: [], turn: 1, seq: 0 };
  const events: GameEvent[] = Array.from({ length: cities }, (_, city) => ({
    ...meta,
    type: 'CityFounded',
    city,
    civ: 0,
    tile: city,
  }));
  events.push(
    {
      ...meta,
      type: 'CityTransferred',
      city: 100,
      from: 1,
      to: 0,
      how: 'captured',
      originalCapital: false,
    },
    { ...meta, type: 'CityRemoved', city: 100, owner: 0, tile: 100 },
  );
  for (let i = 0; i < 20; i++)
    events.push({
      ...meta,
      turn: i === 19 ? turn : turn - 1,
      type: 'PolicyAdopted',
      civ: 0,
      policy: 'pol.tradition_aristocracy',
      free: free && i === 0,
    });
  events.push(
    { ...meta, turn, type: 'CityFounded', civ: 0, city: 101, tile: 101 },
    {
      ...meta,
      turn,
      type: 'PolicyAdopted',
      civ: 0,
      policy: 'pol.tradition_aristocracy',
      free: true,
    },
  );
  const game = {
    majors: [{ civ: 0, metrics: { policy20: { turn, focus } }, focus: [] }],
  } as unknown as Record;
  return {
    outcome: 'timeout' as const,
    collectors: [{ ...policies, rows: policies.collect(game, events, [], rules) }],
  };
}

test('WP-168-AC1 WP-168-AC2 WP-168-AC3 TEST-490 POL-420: compare observed culture milestones by cities and free adoptions at the event', () => {
  const rules = testRuleset();
  const tall = sample(4, 150, true);
  const wide = sample(9, 162, false);
  const report = policyCohortWatches(
    [
      tall,
      wide,
      sample(8, 162, false),
      sample(7, 162, false),
      sample(9, 80, false, 'science'),
      { ...sample(9, 100, false), outcome: 'error' },
    ],
    rules,
  );
  expect(report).toMatchObject({
    tall: { count: 1, median: 150 },
    wide: { count: 2, median: 162 },
    withFreePolicies: { count: 1, median: 150 },
    withoutFreePolicies: { count: 3, median: 162 },
    gaps: [
      row('Tall versus wide median gap (turns)', 12, undefined, 10),
      row('Free versus paid-only median gap (turns)', 12, undefined, 10),
    ],
  });
  expect(
    policyCohortWatches([tall], rules).gaps.map(({ value, warning }) => ({ value, warning })),
  ).toEqual([
    { value: null, warning: false },
    { value: null, warning: false },
  ]);
});
