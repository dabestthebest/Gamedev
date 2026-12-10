import { expect, test } from 'vitest';
import { applyCommand } from '#rules/api.ts';
import { amenitySurplus } from '#rules/cities/amenities.ts';
import { cityHousing, cityYields, waterHousing } from '#rules/cities/economy.ts';
import { specialistOptions, specialistYield } from '#rules/cities/specialists.ts';
import { goldBalance } from '#rules/cities/treasury.ts';
import {
  adjacency,
  districtActive,
  districtGreatPersonPoints,
} from '#rules/districts/selectors.ts';
import type { District } from '#rules/districts/slice.ts';
import { tradeCapacity } from '#rules/trade/capacity.ts';
import type { Effect } from '#rules/effects/types.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset, withRules } from '#tests/support/ruleset.ts';

test('WP-072-AC2 DIST-350: adjacency modifiers match the district or its base type', () => {
  const base = testRuleset();
  const rules = withRules(base, {
    'districts.json': {
      'dist.campus': {
        effects: [
          {
            kind: 'adjacency.flat',
            scope: 'allCities',
            params: { district: 'dist.campus', amount: 1 },
            when: [],
          },
          {
            kind: 'adjacency.flat',
            scope: 'allCities',
            params: { district: 'dist.harbor', amount: 2 },
            when: [],
          },
        ],
      },
    },
  });
  const { state, ctx } = makeState(['g.g.g.'], { rules });
  const effects = rules.records['dist.campus']?.effects as Effect[];
  const read = {
    ...ctx,
    providedEffects: () =>
      effects.map((effect) => ({
        effect,
        source: { kind: 'policy' as const, id: 'fixture', civ: 0, city: null },
      })),
  };
  expect(adjacency(state, read, 0, 'dist.campus', 1).total).toBe(10);
  const withReplacement = {
    ...read,
    rules: {
      ...rules,
      records: {
        ...rules.records,
        'dist.seowon': {
          replaces: 'dist.campus',
          adjacency: [{ match: 'ownFlat', ownTile: true, value: 40 }],
        },
      },
    },
  };
  expect(adjacency(state, withReplacement, 0, 'dist.seowon', 1).total).toBe(50);
});

test('WP-072-AC1 WP-072-AC2 DIST-330 DIST-340 DIST-350 DIST-360: score the first matching row per neighbor and count only own sites', () => {
  const { state, ctx, tiles, units } = makeState(['gSg.gLgCgRg.gF'], {
    units: { S: { owner: 0, type: 'unit.settler' }, F: { owner: 1, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 1;
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.F! }, ctx).ok).toBe(true);
  const tile = tiles.R!;
  const site: District = {
    tile,
    city: state.civs[1]!.capital!,
    type: 'dist.aqueduct',
    builtAs: 'dist.aqueduct',
    complete: false,
    progress: 0,
    cost: 400,
    hp: 0,
    pillaged: false,
    strikeTurn: null,
    buildings: [],
  };
  state.districts.byTile[tile] = site;
  state.map.tiles[tiles.L!]!.relief = 'mountain';
  state.map.tiles[tiles.L!]!.feature = 'feat.rainforest';
  const rules = {
    ...ctx.rules,
    records: {
      ...ctx.rules.records,
      'dist.campus': {
        adjacency: [
          { match: 'relief:mountain', value: 10 },
          { match: 'feature:feat.rainforest', value: 5 },
          { match: 'district', value: 5 },
        ],
      },
      'dist.seowon': { adjacency: [{ match: 'district', value: -10 }] },
    },
  };
  const read = (assumed: { tile: number; kind: 'dist.aqueduct' }[] = []) =>
    adjacency(state, { ...ctx, rules }, 0, 'dist.campus', tiles.C!, assumed);
  expect(read()).toMatchObject({
    total: 10,
    parts: [{ label: 'relief:mountain', value: 10, params: { tile: tiles.L } }],
  });
  expect(read([{ tile: tiles.L!, kind: 'dist.aqueduct' }]).total).toBe(10);
  site.city = state.civs[0]!.capital!;
  site.pillaged = true;
  expect(read().total).toBe(15);
  expect(adjacency(state, { ...ctx, rules }, 0, 'dist.seowon', tiles.C!)).toMatchObject({
    total: 0,
    parts: [{ value: -10 }, { op: 'clamp', value: 10 }],
  });
});

test('WP-072-AC1 DIST-030: occupation, incomplete construction and pillage disable district effects', () => {
  const { state, ctx, tiles, units } = makeState(['gSg.gW'], {
    units: { S: { owner: 0, type: 'unit.settler' }, W: { owner: 3, type: 'unit.warrior' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const district = {
    city: city.id,
    tile: tiles.W!,
    type: 'dist.entertainment_complex' as const,
    builtAs: 'dist.entertainment_complex' as const,
    complete: true,
    pillaged: false,
    cost: 750,
    progress: 750,
    hp: 0,
    strikeTurn: null,
    buildings: [],
  };
  const active = () => districtActive(state, ctx.rules, district);
  expect(active()).toBe(false);
  delete state.units[units.W!];
  expect(active()).toBe(true);
  district.pillaged = true;
  expect(active()).toBe(false);
  district.pillaged = false;
  district.complete = false;
  expect(active()).toBe(false);
  expect(districtActive(state, ctx.rules, state.districts.byTile[city.tile]!)).toBe(true);
});

test('WP-072-AC1 WP-072-AC5 DIST-350 CITY-540: only an active Campus contributes adjacency to city science', () => {
  const { state, ctx, tiles, units } = makeState(['gSgW'], {
    units: { S: { owner: 0, type: 'unit.settler' }, W: { owner: 3, type: 'unit.warrior' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const tile = tiles.W!;
  const district: District = {
    city: city.id,
    tile,
    type: 'dist.campus',
    builtAs: 'dist.campus',
    complete: true,
    pillaged: false,
    cost: 750,
    progress: 750,
    hp: 0,
    strikeTurn: null,
    buildings: [],
  };
  state.districts.byTile[tile] = district;
  const rules = {
    ...ctx.rules,
    records: {
      ...ctx.rules.records,
      'dist.campus': { adjacencyYield: 'science', adjacency: [{ match: 'district', value: 5 }] },
    },
  };
  const science = () => cityYields(state, { ...ctx, rules }, city).science;
  const occupied = science();
  delete state.units[units.W!];
  const active = science();
  expect(active.total).toBe(occupied.total + 5);
  expect(active.parts).toContainEqual(
    expect.objectContaining({ label: 'dist.campus', value: 5, params: { tile } }),
  );
  expect(science()).toEqual(active);
  district.pillaged = true;
  expect(science()).toEqual(occupied);
  district.pillaged = false;
  district.complete = false;
  expect(science()).toEqual(occupied);
});

test('WP-072-AC3 DIST-370: Shipyard production uses its actual active Harbor adjacency', () => {
  const { state, ctx, tiles, units } = makeState(['gS~H~.'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const tile = tiles.H!;
  const harbor: District = {
    city: city.id,
    tile,
    type: 'dist.harbor',
    builtAs: 'dist.harbor',
    complete: true,
    pillaged: false,
    cost: 750,
    progress: 750,
    hp: 0,
    strikeTurn: null,
    buildings: [{ id: 'bld.shipyard', builtAs: 'bld.shipyard', pillaged: false, turn: 1 }],
  };
  state.districts.byTile[tile] = harbor;
  const production = () =>
    cityYields(state, ctx, city).production.parts.find(({ label }) => label === 'bld.shipyard');
  expect(production()?.value).toBe(20);
  harbor.buildings[0]!.pillaged = true;
  expect(production()).toBeUndefined();
  harbor.buildings[0]!.pillaged = false;
  harbor.complete = false;
  expect(production()).toBeUndefined();
});

test('WP-072-AC3 DIST-400 DIST-410 DIST-420: pillage disables points and specialists but not maintenance', () => {
  const { state, ctx, tiles, units } = makeState(['gSgC'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const tile = tiles.C!;
  const campus: District = {
    city: city.id,
    tile,
    type: 'dist.campus',
    builtAs: 'dist.campus',
    complete: true,
    pillaged: false,
    cost: 750,
    progress: 750,
    hp: 0,
    strikeTurn: null,
    buildings: [{ id: 'bld.library', builtAs: 'bld.library', pillaged: false, turn: 1 }],
  };
  state.districts.byTile[tile] = campus;
  const points = () => districtGreatPersonPoints(state, ctx.rules, city.id)['gp.great_scientist'];
  const maintenance = () =>
    goldBalance(state, ctx, city.owner, { goldIncome: { [city.owner]: 0 } })
      .parts.filter(({ label }) =>
        ['BD_GOLD_BUILDING_MAINT', 'BD_GOLD_DISTRICT_MAINT'].includes(label),
      )
      .map(({ value }) => value);
  expect(points()).toMatchObject({
    total: 20,
    parts: [
      { label: 'dist.campus', value: 10 },
      { label: 'bld.library', value: 10 },
    ],
  });
  expect(specialistOptions(state, ctx, city)).toEqual([{ tile, slots: 1 }]);
  expect(specialistYield(state, ctx, city, tile, 'science')).toBe(20);
  expect(maintenance()).toEqual([-10, -10]);
  campus.buildings[0]!.pillaged = true;
  expect(points()?.total).toBe(10);
  expect(specialistOptions(state, ctx, city)).toEqual([]);
  campus.pillaged = true;
  expect(points()).toBeUndefined();
  expect(specialistYield(state, ctx, city, tile, 'science')).toBe(0);
  expect(maintenance()).toEqual([-10, -10]);
});

test('WP-072-AC4 WP-072-AC6 DIST-430 DIST-440: inactive districts lose city benefits, but trade capacity only requires completion', () => {
  const { state, ctx, tiles, units } = makeState(['gSgAgE~H'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const district = (tile: number, type: District['type']): District =>
    (state.districts.byTile[tile] = {
      city: city.id,
      tile,
      type,
      builtAs: type,
      complete: true,
      pillaged: false,
      cost: 0,
      progress: 0,
      hp: 0,
      strikeTurn: null,
      buildings: [],
    });
  const housing = cityHousing(state, ctx, city);
  const amenities = amenitySurplus(state, ctx, city);
  state.tech.civs[0] = {
    known: ['tech.the_wheel'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const aqueduct = district(tiles.A!, 'dist.aqueduct');
  const entertainment = district(tiles.E!, 'dist.entertainment_complex');
  const harbor = district(tiles.H!, 'dist.harbor');
  const water = waterHousing(state, ctx, city.tile);
  expect(water).toBe(2);
  expect(cityHousing(state, ctx, city) - housing).toBe(6 - water);
  expect(amenitySurplus(state, ctx, city)).toBe(amenities + 1);
  expect(tradeCapacity(state, ctx, city.owner)).toBe(2);
  aqueduct.pillaged = entertainment.pillaged = harbor.pillaged = true;
  expect(cityHousing(state, ctx, city)).toBe(housing);
  expect(amenitySurplus(state, ctx, city)).toBe(amenities);
  expect(tradeCapacity(state, ctx, city.owner)).toBe(2);
  harbor.complete = false;
  expect(tradeCapacity(state, ctx, city.owner)).toBe(1);
});
