import { expect, test } from 'vitest';
import type { GameEvent } from '#rules/api.ts';
import { loadCollectors } from '#tools/sim/collectors.ts';
import type { Record } from '#tools/sim/collectors.ts';

const game = {
  setup: { difficulty: 'diff.prince' },
  outcome: 'victory',
  turn: 165,
  type: 'science',
  winner: 0,
  victoryFocus: 'science',
  majors: [{ civ: 0 }, { civ: 1 }],
} as unknown as Record;
const meta = { seq: 0, seenBy: [] };

async function collect(id: string, events: GameEvent[]) {
  return (await loadCollectors())
    .find((collector) => collector.id === id)!
    .collect(game, events, []);
}

test('WP-126g-AC1 TEST-490: wrong-seat and wrong-victory warnings cannot satisfy the lead', async () => {
  const warning = {
    ...meta,
    type: 'VictoryWarning',
    stage: 'tree',
    kind: 'science',
    civ: 0,
    detail: {},
  } as const;
  expect(
    await collect('vic', [
      { ...warning, seenBy: [], civ: 1, turn: 130 },
      { ...warning, seenBy: [], kind: 'culture', turn: 140 },
      { ...warning, seenBy: [], turn: 160 },
    ]),
  ).toContainEqual({
    metric: 'tree warning lead (turns)',
    value: 5,
    band: '≥ 8',
    warning: true,
  });
});

test('WP-126g-AC2 TEST-490: a capture exempts the matching long war regardless of peace pair order', async () => {
  const start = {
    ...meta,
    type: 'WarDeclared',
    turn: 5,
    aggressor: 0,
    target: 1,
    joined: [],
    reason: null,
    casusBelli: 'casus.surprise',
  } as const;
  const peace = { ...meta, type: 'PeaceMade', turn: 50, a: 1, b: 0 } as const;
  const capture = {
    ...meta,
    type: 'CityTransferred',
    turn: 30,
    from: 1,
    to: 0,
    city: 1,
    how: 'captured',
    originalCapital: false,
  } as const;
  const rows = await collect('dip', [{ ...start, joined: [] }, capture, peace]);
  expect(rows).toContainEqual(
    expect.objectContaining({ metric: 'Median completed major war length (turns)', value: 45 }),
  );
  expect(rows).toContainEqual(
    expect.objectContaining({ metric: 'Major wars over 40 turns without a capture', value: 0 }),
  );
});

test('WP-126g-AC3 TEST-490: collector ids follow file order', async () => {
  const ids = (await loadCollectors()).map(({ id }) => id);
  expect(ids).toEqual([...new Set(ids)].sort());
  expect(ids).toEqual(
    expect.arrayContaining([
      'ai',
      'civ',
      'dip',
      'era',
      'loy',
      'map',
      'pol',
      'tech',
      'unit',
      'vic',
      'world',
    ]),
  );
});
