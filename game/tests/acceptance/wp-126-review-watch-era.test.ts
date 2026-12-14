import { expect, test } from 'vitest';
import type { GameEvent } from '#rules/api.ts';
import type { Record } from '#tools/sim/collectors.ts';
import collector from '#tools/sim/metrics/era.ts';

const meta = { seq: 0, seenBy: [] };

test('WP-126g TEST-490: small-game age shares are not graded with four-seat bands', () => {
  for (const count of [2, 3, 4]) {
    const game = {
      setup: { difficulty: 'diff.prince' },
      majors: Array.from({ length: count }),
    } as unknown as Record;
    const events: GameEvent[] = Array.from({ length: count }, (_, civ) => ({
      ...meta,
      type: 'AgeStarted',
      turn: 45,
      civ,
      age: 'normal',
      era: 'era.classical',
    }));
    expect(collector.collect(game, events)).toContainEqual({
      metric: 'era.classical: Golden or Heroic Age share (%)',
      value: 0,
      band: count === 4 ? '20–30' : 'informational',
      warning: count === 4,
    });
  }
});
