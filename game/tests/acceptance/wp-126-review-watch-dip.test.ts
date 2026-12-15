import { expect, test } from 'vitest';
import type { GameEvent } from '#rules/api.ts';
import type { Record } from '#tools/sim/collectors.ts';
import collector from '#tools/sim/metrics/dip.ts';

const meta = { seq: 0, seenBy: [] };

test('WP-126g-AC2 TEST-490: tracks a defensive-pact war without a separate declaration', () => {
  const game = {
    majors: [0, 1, 2].map((civ) => ({ civ })),
    turn: 60,
    outcome: 'timeout',
  } as unknown as Record;
  const events: GameEvent[] = [
    {
      ...meta,
      type: 'WarDeclared',
      turn: 5,
      aggressor: 0,
      target: 1,
      joined: [2],
      reason: null,
      casusBelli: 'casus.surprise',
    },
    {
      ...meta,
      type: 'CityTransferred',
      turn: 20,
      from: 1,
      to: 0,
      city: 1,
      how: 'captured',
      originalCapital: false,
    },
    { ...meta, type: 'PeaceMade', turn: 50, a: 2, b: 0 },
  ];
  expect(collector.collect(game, events)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ metric: 'Median completed major war length (turns)', value: 45 }),
      expect.objectContaining({
        metric: 'Major wars over 40 turns without a capture',
        value: 1,
        warning: true,
      }),
    ]),
  );
});
