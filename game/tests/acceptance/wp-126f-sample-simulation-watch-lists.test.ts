import { expect, test } from 'vitest';
import type { Record } from '#tools/sim/collectors.ts';
import { loadCollectors } from '#tools/sim/collectors.ts';

const snapshot = {
  civ: 0,
  turn: 100,
  capital: 8,
  cities: 2,
  housing: [25, 100],
  amenities: [-6, 1],
  unrest: 1,
  specialists: [],
  districts: 2,
  worked: 8,
  improved: 5,
  routes: 1,
  domestic: 1,
  capacity: 2,
  routeGold: 30,
  gold: 200,
  traders: 1,
  idleTraders: 0,
  suzerain: 0,
  anySuzerain: 1,
  cityStates: 3,
  majorities: 1,
  camps: 0,
  campRaiders: 0,
  attitudes: [],
} satisfies Record['watch'][number];

async function collect(id: string, watch: Record['watch']) {
  const game = { watch, majors: [], setup: { cityStateCount: 3 } } as unknown as Record;
  return (await loadCollectors()).find((collector) => collector.id === id)!.collect(game, [], []);
}

test('WP-126f-AC1 TEST-490: missing or unobserved denominators are not zeroes', async () => {
  expect(await collect('trade', [])).toContainEqual({
    metric: 'T100: median trade share of gold income (%)',
    value: null,
    band: '20–45',
    warning: false,
  });
});

test('WP-126f-AC2 TEST-490: snapshot rows use the eligible cities and worked tiles', async () => {
  expect(await collect('tile', [snapshot])).toContainEqual(
    expect.objectContaining({
      metric: 'T100: worked tiles improved (%)',
      value: 62.5,
    }),
  );
  expect(await collect('rel', [snapshot])).toContainEqual(
    expect.objectContaining({
      metric: 'T100: cities with a majority religion (%)',
      value: 50,
    }),
  );
  expect(await collect('city', [snapshot])).toContainEqual(
    expect.objectContaining({
      metric: 'T100: cities at 25% housing growth (%)',
      value: 50,
    }),
  );
});

test('WP-126f-AC3 TEST-490: out-of-band values are warnings, not errors', async () => {
  expect(await collect('trade', [snapshot])).toContainEqual({
    metric: 'T100: median trade share of gold income (%)',
    value: 15,
    band: '20–45',
    warning: true,
  });
});
