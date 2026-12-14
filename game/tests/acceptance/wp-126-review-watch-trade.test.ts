import { expect, test } from 'vitest';
import type { GameEvent } from '#rules/api.ts';
import type { Record } from '#tools/sim/collectors.ts';
import collector from '#tools/sim/metrics/trade.ts';

test('WP-126f TEST-490: opposite trade mixes warn separately by AI focus', () => {
  const sample = { turn: 100, routes: 4, routeGold: 40, gold: 200, traders: 4, idleTraders: 0 };
  const game = {
    majors: [
      { civ: 0, focus: [{ focus: 'science', focusTurn: 80 }] },
      {
        civ: 1,
        focus: [
          { focus: 'culture', focusTurn: 90 },
          { focus: 'science', focusTurn: 101 },
        ],
      },
    ],
    watch: [
      { ...sample, civ: 0, domestic: 4 },
      { ...sample, civ: 1, domestic: 0 },
    ],
  } as unknown as Record;
  const events: GameEvent[] = [];
  expect(collector.collect(game, events)).toEqual(
    expect.arrayContaining([
      {
        metric: 'T100 science: domestic share of active routes (%)',
        value: 100,
        band: '25–75',
        warning: true,
      },
      {
        metric: 'T100 culture: domestic share of active routes (%)',
        value: 0,
        band: '25–75',
        warning: true,
      },
    ]),
  );
});
