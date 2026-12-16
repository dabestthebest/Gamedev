import { expect, test } from 'vitest';
import type { GameEvent } from '#rules/api.ts';
import { testRuleset } from '#tests/support/ruleset.ts';
import type { Record } from '#tools/sim/collectors.ts';
import { row } from '#tools/sim/measure.ts';
import pol from '#tools/sim/metrics/pol.ts';
import tile from '#tools/sim/metrics/tile.ts';

const meta = { turn: 33, seq: 0, seenBy: [] };
const game = {
  turn: 33,
  outcome: 'victory',
  majors: [
    { civ: 0, metrics: {}, focus: [] },
    { civ: 1, metrics: {}, focus: [] },
  ],
} as unknown as Record;

test('WP-169-AC1 WP-169-AC2 TEST-490 TILE-610: report only trained Builders in the producing city and its owner’s era', () => {
  const built = {
    ...meta,
    type: 'ItemProduced',
    city: 5,
    item: { kind: 'unit', id: 'unit.builder' },
    unit: 8,
  } as const;
  const events: GameEvent[] = [
    { ...meta, type: 'CityFounded', city: 5, civ: 0, tile: 9 },
    built,
    { ...meta, type: 'CityFounded', city: 6, civ: 0, tile: 11 },
    { ...meta, type: 'CivEraEntered', civ: 1, era: 'era.classical' },
    {
      ...meta,
      type: 'CityTransferred',
      city: 5,
      from: 0,
      to: 1,
      how: 'captured',
      originalCapital: false,
    },
    { ...built, unit: 11 },
    { ...meta, type: 'CivEraEntered', civ: 1, era: 'era.ancient' },
    { ...built, unit: 9 },
    {
      ...meta,
      type: 'ItemPurchased',
      city: 5,
      item: built.item,
      unit: 10,
      currency: 'gold',
      cost: 400,
    },
    { ...built, unit: null },
  ];
  expect(
    tile
      .collect(game, events, [], testRuleset())
      .filter(({ metric }) => metric.endsWith('Builders trained')),
  ).toEqual([
    row('City 5 era.ancient: Builders trained', 1),
    row('City 6 era.ancient: Builders trained', 0),
    row('City 5 era.classical: Builders trained', 2),
  ]);
});

test('WP-169-AC3 TEST-490 POL-570: count Legalism grants only for adopting civs', () => {
  const legalism = 'pol.tradition_legalism';
  const adopted = {
    ...meta,
    type: 'PolicyAdopted',
    civ: 0,
    policy: legalism,
    free: false,
  } as const;
  const grant: GameEvent = {
    ...meta,
    type: 'EffectGranted',
    target: { kind: 'city', city: 5 },
    effect: {
      kind: 'building',
      scope: 'thisCity',
      params: { buildings: ['bld.monument'] },
      when: [],
    },
    source: { kind: 'policy', id: legalism, civ: 0, city: null },
  };
  expect(
    pol
      .collect(
        game,
        [adopted, grant, { ...grant, source: { ...grant.source, kind: 'wonder' } }],
        [],
        testRuleset(),
      )
      .filter(({ metric }) => metric.endsWith('Legalism Monument grants')),
  ).toEqual([row('Seat 0: Legalism Monument grants', 1)]);
  expect(pol.collect(game, [adopted], [], testRuleset())).toContainEqual(
    row('Seat 0: Legalism Monument grants', 0),
  );
});

test('WP-169-AC3 TEST-490 POL-570: a patched Legalism building does not count as a Monument', () => {
  const policy = 'pol.tradition_legalism';
  const events: GameEvent[] = [
    { ...meta, type: 'PolicyAdopted', civ: 0, policy, free: false },
    {
      ...meta,
      type: 'EffectGranted',
      target: { kind: 'city', city: 5 },
      effect: {
        kind: 'building',
        scope: 'thisCity',
        params: { buildings: ['bld.granary'], cities: { kind: 'target' }, goldFallback: false },
        when: [],
      },
      source: { kind: 'policy', id: policy, civ: 0, city: null },
    },
  ];
  expect(pol.collect(game, events, [], testRuleset())).toContainEqual(
    row('Seat 0: Legalism Monument grants', 0),
  );
});
