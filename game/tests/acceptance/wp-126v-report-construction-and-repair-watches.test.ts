import { expect, test } from 'vitest';
import type { GameEvent } from '#rules/api.ts';
import { testRuleset } from '#tests/support/ruleset.ts';
import type { Record } from '#tools/sim/collectors.ts';
import districts from '#tools/sim/metrics/dist.ts';
import tiles from '#tools/sim/metrics/tile.ts';
import { row } from '#tools/sim/measure.ts';

const record = { majors: [{ civ: 0 }] } as unknown as Record;
const meta = { seq: 0, seenBy: [], turn: 2 };

test('WP-126v-AC1 WP-126v-AC2 TEST-490: construction uses current capital status and repairs are split by target', () => {
  const campus = { district: 'dist.campus' } as const;
  const events: GameEvent[] = [
    { ...meta, type: 'CityFounded', civ: 0, city: 1, tile: 1 },
    { ...meta, type: 'CityFounded', civ: 0, city: 2, tile: 2, turn: 3 },
    { ...meta, ...campus, type: 'DistrictPlaced', city: 2, tile: 20, cost: 750, seq: 2, turn: 10 },
    { ...meta, type: 'CapitalMoved', civ: 0, from: 1, to: 2, seq: 3, turn: 11 },
    { ...meta, ...campus, type: 'DistrictCompleted', city: 2, tile: 20, seq: 4, turn: 17 },
    { ...meta, ...campus, type: 'DistrictPlaced', city: 1, tile: 10, cost: 750, seq: 5, turn: 20 },
    { ...meta, ...campus, type: 'DistrictCompleted', city: 1, tile: 10, seq: 6, turn: 30 },
    { ...meta, type: 'DistrictRepaired', tile: 20, building: null, turn: 35 },
    { ...meta, type: 'DistrictRepaired', tile: 20, building: 'bld.library', turn: 36 },
  ];
  expect(districts.collect(record, events, [], testRuleset())).toEqual(
    expect.arrayContaining([
      row('Median specialty district build time in capitals (turns)', 8),
      row('Median specialty district build time in other cities (turns)', 11),
      row('Districts repaired', 1),
      row('District buildings repaired', 1),
    ]),
  );
});

test('WP-126v-AC3 TEST-490: replaced and unresolved improvements do not count as repaired pillages', () => {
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
  const events: GameEvent[] = [
    { ...pillage, tile: 10, turn: 5 },
    { ...pillage, tile: 11, turn: 6 },
    { ...meta, type: 'TileChanged', tile: 11, fields: ['improvement', 'pillaged'], turn: 7 },
    { ...pillage, tile: 12, turn: 8 },
    { ...meta, type: 'ImprovementRepaired', tile: 10, improvement: 'imp.farm', turn: 12 },
  ];
  expect(tiles.collect(record, events)).toEqual(
    expect.arrayContaining([
      row('Improvements repaired', 1),
      row('Median turns from improvement pillage to repair', 7),
    ]),
  );
});

test('WP-126v-AC1 TEST-490: district build times exclude city-state ownership but include captured cities held by majors', () => {
  const site = { ...meta, city: 3, tile: 30, district: 'dist.campus' } as const;
  const events: GameEvent[] = [
    { ...site, type: 'DistrictPlaced', cost: 750, seq: 1, turn: 30 },
    { ...site, type: 'DistrictCompleted', seq: 2, turn: 35 },
    {
      ...meta,
      type: 'CityTransferred',
      city: 3,
      from: 1,
      to: 0,
      how: 'captured',
      originalCapital: false,
      seq: 3,
      turn: 40,
    },
    { ...site, tile: 31, type: 'DistrictPlaced', cost: 750, seq: 4, turn: 41 },
    { ...site, tile: 31, type: 'DistrictCompleted', seq: 5, turn: 50 },
  ];
  expect(districts.collect(record, events, [], testRuleset())).toEqual(
    expect.arrayContaining([
      row('First specialty district completion turn', 50),
      row('Median specialty district build time (turns)', 10),
      row('Median specialty district build time in capitals (turns)', null),
      row('Median specialty district build time in other cities (turns)', 10),
    ]),
  );
});
