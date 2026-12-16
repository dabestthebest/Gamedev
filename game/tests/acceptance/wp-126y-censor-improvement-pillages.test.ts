import { expect, test } from 'vitest';
import type { GameEvent } from '#rules/api.ts';
import type { Record } from '#tools/sim/collectors.ts';
import tiles from '#tools/sim/metrics/tile.ts';
import { row } from '#tools/sim/measure.ts';

const meta = { seq: 0, seenBy: [], turn: 5 };
const pillage = {
  ...meta,
  type: 'Pillaged',
  target: 'improvement',
  id: 'imp.farm',
  by: 1,
  unit: 1,
  healed: 0,
  loot: { food: 0, production: 0, gold: 200, science: 0, culture: 0, faith: 0 },
} as const;

test('WP-126y-AC1 WP-126y-AC2 WP-126y-AC3 TEST-490: censor at replacement or observation end without changing repair time', () => {
  const events: GameEvent[] = [
    { ...pillage, tile: 10 },
    { ...pillage, tile: 11 },
    { ...meta, type: 'TileChanged', tile: 11, fields: ['improvement', 'pillaged'], turn: 7 },
    { ...pillage, tile: 11, turn: 8 },
    { ...pillage, tile: 12, turn: 9 },
    { ...meta, type: 'ImprovementRepaired', tile: 10, improvement: 'imp.farm', turn: 12 },
  ];
  const game = { turn: 18, majors: [] } as unknown as Record;
  expect(tiles.collect(game, events)).toEqual(
    expect.arrayContaining([
      row('Median turns from improvement pillage to repair', 7),
      row('Improvement pillages censored before repair', 3),
      row('Median observed turns for censored improvement pillages', 9),
    ]),
  );
  expect(tiles.collect(game, [])).toContainEqual(
    row('Median observed turns for censored improvement pillages', null),
  );
});

test('WP-126y-AC1 TEST-490: a timeout censors at the last played turn, not the next turn', () => {
  const game = { outcome: 'timeout', turn: 19, majors: [] } as unknown as Record;
  const events: GameEvent[] = [{ ...pillage, tile: 10, turn: 18 }];
  expect(tiles.collect(game, events)).toContainEqual(
    row('Median observed turns for censored improvement pillages', 0),
  );
  expect(tiles.collect({ ...game, outcome: 'victory' }, events)).toContainEqual(
    row('Median observed turns for censored improvement pillages', 1),
  );
});
