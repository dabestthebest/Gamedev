import { expect, test } from 'vitest';
import { applyCommand } from '#rules/api.ts';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { borderCulture } from '#rules/cities/borders.ts';
import { assignCitizens, cityYields, foodToGrow } from '#rules/cities/economy.ts';
import type { Effect } from '#rules/effects/types.ts';
import { transact } from '#rules/engine/transaction.ts';
import { processRound } from '#rules/turn/order.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

test('WP-034 CITY-250: Landed Elite food keeps higher-scoring capital assignments', () => {
  const { state, ctx, tiles, units } = makeState(['PFgBDH', ' gGg.g.'], {
    units: { B: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.B! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  city.population = 2;
  city.focus = 'production';
  assignCitizens(state, ctx, city);
  expect(city.worked).toContain(tiles.G);
  state.culture.civs[0] = {
    culture: 0,
    lifetime: 0,
    freePolicies: 2,
    policies: [],
    treesCompleted: [],
  };
  for (const policy of ['pol.tradition_opener', 'pol.tradition_landed_elite'] as const)
    expect(applyCommand(state, { type: 'AdoptPolicy', civ: 0, policy }, ctx).ok).toBe(true);
  expect(city.worked).toEqual([tiles.F, tiles.H]);
  expect(cityYields(state, ctx, city).food.total).toBe(10);
  expectInvariants(state, ctx);
});

test('WP-034-AC6 CITY-350 CITY-540 CITY-560: city providers affect yields, growth and border culture', () => {
  const { state, ctx, units } = makeState(['gAgBgC'], {
    units: { B: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.B! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const effects: Effect[] = [
    { kind: 'yield.flat', scope: 'capital', params: { yield: 'culture', amount: 20 }, when: [] },
    { kind: 'border.pct', scope: 'allCities', params: { pct: 33 }, when: [] },
    { kind: 'growth.pct', scope: 'allCities', params: { pct: 10 }, when: [] },
  ];
  const withPolicy = {
    ...ctx,
    providedEffects: (...[, , target]: Parameters<NonNullable<typeof ctx.providedEffects>>) =>
      target.kind === 'city'
        ? effects.map((effect) => ({
            effect,
            source: { kind: 'policy' as const, id: 'pol.fixture', city: null, civ: 0 },
          }))
        : [],
  };
  const yields = cityYields(state, withPolicy, city);
  expect(yields.culture.total).toBe(cityYields(state, ctx, city).culture.total + 20);
  expect(borderCulture(state, withPolicy, city, 70)).toBe(93);
  processRound(state, withPolicy, SYSTEMS, { growth: ROUND_STEPS.growth }, {});
  expect(city.food).toBe(22);
});

test('WP-034-AC1 CITY-390 TILE-730: lump food is credited now and grows the city only in the next growth step', () => {
  const { state, ctx, tiles, units } = makeState(['gSgTg.'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const food = foodToGrow(ctx, city.population);
  const events = transact(
    state,
    ctx,
    SYSTEMS,
    (tx) => {
      tx.emit(
        {
          type: 'ResourceHarvested',
          tile: tiles.T!,
          resource: 'res.wheat',
          city: city.id,
          gained: { food, production: 0, gold: 0, science: 0, culture: 0, faith: 0 },
        },
        { tiles: [tiles.T!], civs: [0], global: false },
      );
    },
    { logged: new Set(), depthMax: 4, deliver: true },
  );
  expect(events.some(({ type }) => type === 'CityGrew')).toBe(false);
  expect(city).toMatchObject({ food, population: 1 });
  expect(processRound(state, ctx, SYSTEMS, { growth: ROUND_STEPS.growth }, {})).toContainEqual(
    expect.objectContaining({ type: 'CityGrew', population: 2 }),
  );
  expectInvariants(state, ctx);
});

test('WP-034-AC1 CITY-160 CITY-180 CITY-370: natural growth claims the first tied frontier tile without spending culture', () => {
  const { state, ctx, tiles, units } = makeState(['gAg.gBg.gC'], {
    units: { B: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.B! }, ctx).ok).toBe(true);
  const city = Object.values(state.cities)[0]!;
  expect(state.map.tiles[tiles.A!]!.owner).toBeNull();
  expect(state.map.tiles[tiles.C!]!.owner).toBeNull();
  city.food = foodToGrow(ctx, 1);
  city.border = { store: 70, claimed: 2 };
  const events = processRound(state, ctx, SYSTEMS, { growth: ROUND_STEPS.growth }, {});
  expect(city.population).toBe(2);
  expect(events.filter(({ type }) => type === 'TileClaimed')).toMatchObject([
    { city: city.id, tile: tiles.A, cause: 'growth' },
  ]);
  expect(state.map.tiles[tiles.A!]!).toMatchObject({ owner: 0, city: city.id });
  expect(state.map.tiles[tiles.C!]!.owner).toBeNull();
  expect(city.border).toEqual({ store: 70, claimed: 2 });
  expectInvariants(state, ctx);
});

test('WP-034-AC1 CITY-240 CITY-250 CITY-360 CITY-370 CITY-540: citizen ties and Palace yields feed growth', () => {
  const { state, ctx, tiles } = makeState(['gAgBgC'], {
    units: { B: { owner: 0, type: 'unit.settler' } },
  });
  const unit = Object.values(state.units)[0]!;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: unit.id }, ctx).ok).toBe(true);
  const city = Object.values(state.cities)[0]!;
  expect(city.worked).toEqual([tiles.A]);
  const yields = cityYields(state, ctx, city);
  expect(yields.food.total).toBe(20);
  expect(yields.production.parts.map(({ label, value }) => [label, value])).toEqual([
    ['BD_CITY_CENTER', 10],
    ['BD_CITY_TILES', 0],
    ['bld.palace', 20],
  ]);
  expect(foodToGrow(ctx, 1)).toBe(120);
  city.food = 100;
  const events = processRound(state, ctx, SYSTEMS, { growth: ROUND_STEPS.growth }, {});
  expect(events).toContainEqual(expect.objectContaining({ type: 'CityGrew', population: 2 }));
  expect(city).toMatchObject({ population: 2, food: 0, worked: [tiles.A, tiles.C] });
  expectInvariants(state, ctx);
});
