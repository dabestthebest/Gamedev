import { expect, test } from 'vitest';
import type { GameEvent } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';
import type { Record } from '#tools/sim/collectors.ts';
import city from '#tools/sim/metrics/city.ts';
import loy from '#tools/sim/metrics/loy.ts';
import rel from '#tools/sim/metrics/rel.ts';

test('WP-126l-AC1 WP-126l-AC2 WP-126l-AC3 TEST-490: event-only watch rows preserve attribution and censoring', () => {
  const base = { seq: 0, seenBy: [] };
  const events: GameEvent[] = [
    { ...base, type: 'CityFounded', city: 1, civ: 0, tile: 3, turn: 1 },
    { ...base, type: 'TileClaimed', city: 1, cause: 'purchase', tile: 4, turn: 3 },
    { ...base, type: 'CityRevolted', city: 1, from: 0, turn: 10 },
    {
      ...base,
      type: 'CityTransferred',
      city: 1,
      from: 0,
      to: 2,
      how: 'revolted',
      originalCapital: false,
      turn: 10,
    },
    {
      ...base,
      type: 'CityTransferred',
      city: 1,
      from: 2,
      to: 1,
      how: 'joined',
      originalCapital: false,
      turn: 18,
    },
    { ...base, type: 'TileClaimed', city: 1, cause: 'purchase', tile: 5, turn: 20 },
    { ...base, type: 'CityRevolted', city: 2, from: 0, turn: 30 },
    {
      ...base,
      type: 'ReligionFounded',
      civ: 0,
      religion: 'religion.test',
      holyCity: 1,
      beliefs: ['bel.world_church'],
      turn: 30,
    },
    {
      ...base,
      type: 'ReligionEnhanced',
      civ: 0,
      religion: 'religion.test',
      beliefs: ['bel.work_ethic'],
      turn: 41,
    },
  ];
  const game = {
    majors: [0, 1].map((civ) => ({ civ, metrics: { shortfalls: [], debtDisbands: 0 } })),
  } as unknown as Record;
  const { ctx } = makeState(['g.g.g.']);
  const value = (metric: string) => expect.objectContaining({ metric, value: 1 });
  expect(city.collect(game, events)).toEqual(
    expect.arrayContaining([value('Seat 0: purchased tiles'), value('Seat 1: purchased tiles')]),
  );
  expect(loy.collect(game, events, [], ctx.rules)).toContainEqual(
    expect.objectContaining({
      metric: 'Median completed Free City lifetime (turns)',
      value: 8,
    }),
  );
  expect(rel.collect(game, events, [], ctx.rules)).toEqual(
    expect.arrayContaining([
      value('bel.world_church: chosen'),
      value('bel.work_ethic: chosen'),
      expect.objectContaining({ metric: 'bel.cross_cultural_dialogue: chosen', value: 0 }),
    ]),
  );
});
