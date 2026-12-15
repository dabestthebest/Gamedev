import { expect, test } from 'vitest';
import type { GameEvent } from '#rules/api.ts';
import type { Record } from '#tools/sim/collectors.ts';
import collector from '#tools/sim/metrics/tech.ts';
import { majorObservation } from '#tools/sim/observations.ts';

const meta = { seq: 0, seenBy: [] };

test('WP-126g TEST-490: tech era pacing uses completion milestones, not entry events', () => {
  const observation = majorObservation();
  for (let i = 0; i < 16; i++)
    observation.event(
      {
        ...meta,
        type: 'TechResearched',
        civ: 0,
        tech: 'tech.pottery',
        turn: i < 10 ? 42 : 66,
        cause: 'research',
      },
      'science',
    );
  const game = {
    majors: [{ civ: 0, focus: [{ focus: 'science', focusTurn: 1 }], metrics: observation.data }],
  } as unknown as Record;
  const events: GameEvent[] = [
    { ...meta, type: 'CivEraEntered', civ: 0, era: 'era.classical', turn: 28 },
    { ...meta, type: 'CivEraEntered', civ: 0, era: 'era.medieval', turn: 54 },
  ];
  const lengths = collector
    .collect(game, events)
    .filter(({ metric }) => /turns before|tech era length/.test(metric));
  expect(lengths.map(({ value, warning }) => [value, warning])).toEqual([
    [42, false],
    [24, false],
  ]);
});
