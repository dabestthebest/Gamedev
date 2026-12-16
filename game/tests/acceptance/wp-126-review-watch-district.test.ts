import { expect, test } from 'vitest';
import type { GameEvent } from '#rules/api.ts';
import type { Record } from '#tools/sim/collectors.ts';
import ai from '#tools/sim/metrics/ai.ts';
import collector from '#tools/sim/metrics/dist.ts';
import { watchSnapshot } from '#tools/sim/watch-snapshot.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { applyCommand } from '#rules/api.ts';
import { makeState } from '../support/makeState.ts';

const meta = { seq: 0, seenBy: [] };

test('WP-126h TEST-490: Aqueducts do not enter specialty district metrics', () => {
  const rules = loadRuleset();
  const { state, ctx, units } = makeState(['gAg.g.'], {
    rules,
    units: { A: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  const center = state.districts.byTile[0]!;
  state.districts.byTile[1] = { ...center, type: 'dist.aqueduct', tile: 1 };
  state.districts.byTile[2] = { ...center, type: 'dist.campus', tile: 2 };
  const snapshot = watchSnapshot(state, ctx, 0, 100, 0);
  const game = { majors: [{ civ: 0 }], watch: [snapshot] } as unknown as Record;
  const events: GameEvent[] = [
    {
      ...meta,
      type: 'DistrictPlaced',
      city: center.city,
      district: 'dist.aqueduct',
      tile: 1,
      turn: 15,
      cost: 400,
    },
    {
      ...meta,
      type: 'DistrictCompleted',
      city: center.city,
      district: 'dist.aqueduct',
      tile: 1,
      seq: 1,
      turn: 35,
      adjacency: 0,
    },
    {
      ...meta,
      type: 'DistrictPlaced',
      city: center.city,
      district: 'dist.campus',
      tile: 2,
      seq: 2,
      turn: 40,
      cost: 750,
    },
    {
      ...meta,
      type: 'DistrictCompleted',
      city: center.city,
      district: 'dist.campus',
      tile: 2,
      seq: 3,
      turn: 49,
      adjacency: 20,
    },
  ];
  expect(
    collector.collect(
      game,
      [{ ...meta, type: 'CityFounded', civ: 0, city: center.city, tile: 0, turn: 1 }, ...events],
      [],
      rules,
    ),
  ).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ metric: 'First specialty district completion turn', value: 49 }),
      expect.objectContaining({
        metric: 'Median specialty district build time (turns)',
        value: 10,
      }),
      expect.objectContaining({ metric: 'Completed districts below 1 adjacency (%)', value: 0 }),
      expect.objectContaining({ metric: 'T100: completed specialty districts per city', value: 1 }),
    ]),
  );
  const aiGame = {
    majors: [{ civ: 0 }],
    captures: [],
    sieges: [],
    watch: [],
  } as unknown as Record;
  expect(
    ai.collect(
      aiGame,
      [{ ...meta, type: 'CityFounded', civ: 0, city: center.city, tile: 0, turn: 1 }, ...events],
      [],
      rules,
    ),
  ).toContainEqual(
    expect.objectContaining({
      metric: 'Seat 0: first specialty district in capital turn',
      value: 49,
    }),
  );
});
