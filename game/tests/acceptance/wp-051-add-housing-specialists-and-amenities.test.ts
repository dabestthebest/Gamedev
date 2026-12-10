import { expect, test } from 'vitest';
import { applyCommand } from '#rules/api.ts';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { cityHousing, cityYields, foodToGrow, housingMultiplier } from '#rules/cities/economy.ts';
import type { Effect } from '#rules/effects/types.ts';
import { processRound } from '#rules/turn/order.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';
import { testRuleset, withRules } from '#tests/support/ruleset.ts';

test.each([
  ['B', 2],
  ['C', 1],
] as const)(
  'WP-051-AC3 CITY-400 review 1c3a_0001: Lighthouse housing at City Center %s adds %i',
  (center, bonus) => {
    const { state, ctx, tiles, units } = makeState(['~AgBgC'], {
      rivers: [['B', 'C']],
      units: { [center]: { owner: 0, type: 'unit.settler' } },
    });
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units[center]! }, ctx).ok).toBe(
      true,
    );
    const city = state.cities[state.civs[0]!.capital!]!;
    const before = cityHousing(state, ctx, city);
    expect(before).toBe(6);
    const harbor = tiles.A!;
    state.districts.byTile[harbor] = {
      ...state.districts.byTile[city.tile]!,
      tile: harbor,
      type: 'dist.harbor',
      builtAs: 'dist.harbor',
      buildings: [{ id: 'bld.lighthouse', builtAs: 'bld.lighthouse', pillaged: false, turn: 1 }],
    };
    expect(cityHousing(state, ctx, city)).toBe(before + bonus);
  },
);

test('WP-051-AC2 CITY-310: specialists stack generic policy bonuses with matching building bonuses', () => {
  const effect = (district: string, amount: number) => ({
    kind: 'specialist.yield',
    scope: 'thisCity',
    params: { district, yield: 'science', amount },
    when: [],
  });
  const rules = withRules(testRuleset(), {
    'buildings.json': {
      'bld.shrine': { effects: [effect('dist.holy_site', 2), effect('dist.campus', 8)] },
    },
  });
  const { state, ctx, tiles, units } = makeState(['gAgBgC'], {
    rules,
    units: { B: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.B! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const tile = tiles.C!;
  state.districts.byTile[tile] = {
    ...state.districts.byTile[city.tile]!,
    tile,
    type: 'dist.holy_site',
    builtAs: 'dist.holy_site',
    buildings: [{ id: 'bld.shrine', builtAs: 'bld.shrine', pillaged: false, turn: 1 }],
  };
  const provider = {
    ...ctx,
    providedEffects: () => [
      {
        effect: { ...effect('any', 10), scope: 'allCities' } satisfies Effect,
        source: { kind: 'policy' as const, id: 'fixture', civ: 0, city: null },
      },
    ],
  };
  expect(
    applyCommand(
      state,
      { type: 'SetSpecialists', civ: 0, city: city.id, district: tile, count: 1 },
      ctx,
    ).ok,
  ).toBe(true);
  expect(cityYields(state, provider, city).science.parts).toContainEqual(
    expect.objectContaining({ label: 'BD_CITY_SPECIALISTS', value: 30 }),
  );
  expect(cityYields(state, provider, city).faith.parts).toContainEqual(
    expect.objectContaining({ label: 'BD_CITY_SPECIALISTS', value: 20 }),
  );
});

test('WP-051-AC1 AC2 CITY-300 CITY-310 CITY-320 CITY-330: locked specialists yield science and are reassigned when slots disappear', () => {
  const base = testRuleset();
  const rules = {
    ...base,
    records: {
      ...base.records,
      'dist.campus': { specialistYield: { science: 20 } },
      'bld.library': { specialistSlots: 1 },
    },
  };
  const { state, ctx, tiles, units } = makeState(['gAgBgC'], {
    rules,
    units: { B: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.B! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const tile = tiles.C!;
  state.districts.byTile[tile] = {
    ...state.districts.byTile[city.tile]!,
    tile,
    type: 'dist.campus',
    builtAs: 'dist.campus',
    buildings: [{ id: 'bld.library', builtAs: 'bld.library', pillaged: false, turn: 1 }],
  };
  const command = {
    type: 'SetSpecialists',
    civ: 0,
    city: city.id,
    district: tile,
    count: 1,
  } as const;
  expect(applyCommand(state, { ...command, count: 2 }, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_CITY_SPECIALIST_INVALID',
  });
  expect(applyCommand(state, command, ctx).ok).toBe(true);
  expect(city.specialistLocks).toEqual([tile]);
  expect(city.specialists).toEqual({ [tile]: 1 });
  expect(cityYields(state, ctx, city).science.parts).toContainEqual(
    expect.objectContaining({ label: 'BD_CITY_SPECIALISTS', value: 20 }),
  );
  state.districts.byTile[tile]!.buildings[0]!.pillaged = true;
  processRound(state, ctx, SYSTEMS, {}, {});
  expect(city.specialists).toEqual({});
  expect(city.specialistLocks).toEqual([tile]);
  expect(city.worked).toEqual([tiles.A]);
  expectInvariants(state, ctx);
});

test('WP-051-AC3 AC4 AC5 CITY-410 CITY-440 CITY-470 CITY-480 CITY-500 CITY-510: urban pressure slows yields and stops growth; peace decays weariness', () => {
  const { state, ctx, units } = makeState(['gAgBgC'], {
    units: { B: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.B! }, ctx).ok).toBe(true);
  const civ = state.civs[0]!;
  const city = state.cities[civ.capital!]!;
  expect(housingMultiplier(state, ctx, city)).toBe(100);
  city.population = 3;
  expect(housingMultiplier(state, ctx, city)).toBe(25);
  city.population = 7;
  expect(housingMultiplier(state, ctx, city)).toBe(0);
  city.food = foodToGrow(ctx, city.population);
  civ.warWeariness = 150;
  expect(cityYields(state, ctx, city).science.parts).toContainEqual(
    expect.objectContaining({ label: 'BD_CITY_AMENITIES', value: -17 }),
  );
  expect(
    applyCommand(
      state,
      {
        type: 'SetQueue',
        city: city.id,
        civ: 0,
        items: [{ kind: 'unit', id: 'unit.settler' }],
        repeat: false,
      },
      ctx,
    ),
  ).toMatchObject({ ok: false, reason: 'ERR_CITY_NOT_BUILDABLE' });
  processRound(
    state,
    ctx,
    SYSTEMS,
    { growth: ROUND_STEPS.growth, warWeariness: ROUND_STEPS.warWeariness },
    {},
  );
  expect(city.population).toBe(7);
  expect(civ.warWeariness).toBe(125);
  expectInvariants(state, ctx);
});
