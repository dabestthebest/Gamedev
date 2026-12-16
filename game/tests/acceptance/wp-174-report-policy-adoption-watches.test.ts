import { expect, test } from 'vitest';
import type { GameEvent } from '#rules/api.ts';
import type { Record } from '#tools/sim/collectors.ts';
import { row } from '#tools/sim/measure.ts';
import collector from '#tools/sim/metrics/pol.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-174-AC1 WP-174-AC2 WP-174-AC3 TEST-490 POL-320 POL-420 POL-570: grade adoption bands and count only observed first policies', () => {
  const rules = loadRuleset();
  const game = {
    majors: [0, 1, 2].map((civ) => ({ civ, metrics: {}, focus: [] })),
  } as unknown as Record;
  const adoptions = [
    [0, 'pol.tradition_opener'],
    [0, 'pol.tradition_legalism'],
    [1, 'pol.liberty_opener'],
    [1, 'pol.tradition_opener'],
  ] as const;
  const events: GameEvent[] = adoptions.map(([civ, policy], seq) => ({
    type: 'PolicyAdopted',
    seenBy: [],
    turn: 15 + seq,
    seq,
    civ,
    policy,
    free: seq === 0,
  }));
  expect(collector.collect(game, events, [], rules)).toEqual(
    expect.arrayContaining([
      row('ptree.tradition: policy adoption share (%)', 75, 8, 30),
      row('ptree.liberty: policy adoption share (%)', 25, 8, 30),
      row('ptree.honor: policy adoption share (%)', 0, 8, 30),
      row('Seat 0: Legalism Monument grants', 0, 2, 3),
      row('Tradition share of first policies (%)', 50),
    ]),
  );
  expect(collector.collect(game, [], [], rules)).toEqual(
    expect.arrayContaining([
      row('ptree.tradition: policy adoption share (%)', null, 8, 30),
      row('Tradition share of first policies (%)', null),
    ]),
  );
});
