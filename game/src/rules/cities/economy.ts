import { POW15_X1000 } from '#core/_generated/tables.ts';
import { roundHalfUp } from '#core/fixed.ts';
import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { Effect } from '#rules/effects/types.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { hasFreshWater, isCoastal, isWorkable, neighbours } from '#rules/map/selectors.ts';
import type { City } from '#rules/state/types.ts';
import { breakdown, breakdownPart, resourceVisible, tileYield } from '#rules/tiles/selectors.ts';

const kinds = ['food', 'production', 'gold', 'science', 'culture', 'faith'] as const;
const balancedGrowing = [6, 6, 3, 4, 4, 3] as const;
const count = (ctx: RulesContext<Ruleset>, key: string, fallback: number) =>
  ctx.rules.constants.CITY?.[key] ?? fallback;
const citizensEat = (ctx: RulesContext<Ruleset>, city: City) =>
  city.population * count(ctx, 'FOOD_PER_CITIZEN', 20);

function buildingEffects(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, city: City) {
  return Object.values(state.districts.byTile)
    .filter((district) => district.city === city.id && district.complete && !district.pillaged)
    .flatMap((district) => district.buildings)
    .filter((bld) => !bld.pillaged)
    .sort((a, b) => (a.id < b.id ? -1 : Number(a.id !== b.id)))
    .flatMap(({ id }) =>
      ((ctx.rules.records[id]?.effects ?? []) as Effect[])
        .filter((effect) => effect.scope === 'thisCity' && !effect.when.length)
        .map((effect) => ({ id, effect })),
    );
}

export function centerYields(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, city: City) {
  const source = tileYield(state, ctx, city.tile, city.owner);
  return {
    food: Math.max(source.food.total, count(ctx, 'CITY_CENTER_MIN_FOOD', 20)),
    production: Math.max(source.production.total, count(ctx, 'CITY_CENTER_MIN_PRODUCTION', 10)),
    gold: source.gold.total + count(ctx, 'CITY_CENTER_GOLD', 10),
    science: source.science.total,
    culture: source.culture.total,
    faith: source.faith.total,
  };
}

export function cityYields(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, city: City) {
  const center = centerYields(state, ctx, city);
  const worked = city.worked.map((tile) => tileYield(state, ctx, tile, city.owner));
  const effects = buildingEffects(state, ctx, city);
  const unemployed = Math.max(
    0,
    city.population -
      city.worked.length -
      Object.values(city.specialists).reduce((sum, n) => sum + n, 0),
  );
  function amount(kind: (typeof kinds)[number]) {
    const parts = [
      breakdownPart('BD_CITY_CENTER', center[kind]),
      breakdownPart(
        'BD_CITY_TILES',
        worked.reduce((sum, t) => sum + t[kind].total, 0),
      ),
    ];
    if (kind === 'production' && unemployed)
      parts.push(
        breakdownPart('BD_CITY_UNEMPLOYED', unemployed * count(ctx, 'UNEMPLOYED_PRODUCTION', 10)),
      );
    if (kind === 'science')
      parts.push(
        breakdownPart('BD_CITY_POPULATION', city.population * count(ctx, 'SCIENCE_PER_CITIZEN', 5)),
      );
    for (const { id, effect } of effects)
      if (
        effect.kind === 'yield.flat' &&
        effect.params.yield === kind &&
        typeof effect.params.amount === 'number'
      )
        parts.push(
          breakdownPart(id, effect.params.amount, 'add', {
            kind: 'building',
            id,
            civ: city.owner,
            city: city.id,
          }),
        );
    if (kind === 'food') parts.push(breakdownPart('BD_CITY_EATEN', -citizensEat(ctx, city), 'add'));
    return breakdown('T10', parts);
  }
  return {
    food: amount('food'),
    production: amount('production'),
    gold: amount('gold'),
    science: amount('science'),
    culture: amount('culture'),
    faith: amount('faith'),
  };
}

function housingMultiplier(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, city: City) {
  const water = hasFreshWater(state, city.tile)
    ? count(ctx, 'HOUSING_FRESH_WATER', 5)
    : isCoastal(state, city.tile)
      ? count(ctx, 'HOUSING_COASTAL', 3)
      : count(ctx, 'HOUSING_NO_WATER', 2);
  const housing =
    water +
    Math.floor(
      buildingEffects(state, ctx, city).reduce(
        (sum, { effect }) =>
          sum +
          (effect.kind === 'housing.flat' && typeof effect.params.amount === 'number'
            ? effect.params.amount
            : 0),
        0,
      ) / 10,
    );
  return city.population < housing
    ? 100
    : city.population <= housing + count(ctx, 'HOUSING_CAPPED_BAND', 3)
      ? 25
      : 0;
}

export function canWork(state: Readonly<GameState>, city: City, tile: number) {
  const at = (i: number) => toAxial(tileOffset(i, state.map.width));
  return (
    state.map.tiles[tile]?.city === city.id &&
    isWorkable(state, tile) &&
    hexDistance(at(tile), at(city.tile)) <= 3
  );
}

export function assignCitizens(state: GameState, ctx: RulesContext<Ruleset>, city: City) {
  const h = housingMultiplier(state, ctx, city);
  const weights =
    city.focus === 'balanced'
      ? [h === 100 ? balancedGrowing[0] : h === 25 ? 3 : 1, ...balancedGrowing.slice(1)]
      : city.focus === 'food'
        ? [12, 4, 2, 2, 2, 2]
        : kinds.map((kind) =>
            kind === city.focus
              ? 12
              : kind === 'food'
                ? h === 100
                  ? 4
                  : h === 25
                    ? 2
                    : 1
                : kind === 'production'
                  ? 4
                  : 2,
          );
  const defined = (tile: number, values: number[]) => ({
    tile,
    food: values[0]!,
    total: values.reduce((sum, n) => sum + n, 0),
    score: values.reduce((sum, n, i) => sum + n * weights[i]!, 0),
  });
  const rank = (a: ReturnType<typeof defined>, b: ReturnType<typeof defined>) =>
    b.score - a.score || b.total - a.total || a.tile - b.tile;
  const tiles = state.map.tiles
    .flatMap((_, tile) => {
      if (!canWork(state, city, tile)) return [];
      const yields = tileYield(state, ctx, tile, city.owner);
      return [
        defined(
          tile,
          kinds.map((kind) => yields[kind].total),
        ),
      ];
    })
    .sort(rank);
  const locked = tiles.filter(({ tile }) => city.locked.includes(tile)).slice(0, city.population);
  const options = tiles.filter((entry) => !locked.includes(entry));
  const unemployed = defined(Number.MAX_SAFE_INTEGER, [
    0,
    count(ctx, 'UNEMPLOYED_PRODUCTION', 10),
    0,
    0,
    0,
    0,
  ]);
  const assigned = Array.from({ length: city.population - locked.length }, () =>
    options[0] && options[0].score >= unemployed.score ? options.shift()! : unemployed,
  );
  let food =
    centerYields(state, ctx, city).food -
    citizensEat(ctx, city) +
    [...locked, ...assigned].reduce((sum, entry) => sum + entry.food, 0);
  while (food < 0) {
    const swap = assigned
      .flatMap((a, i) =>
        options
          .filter((b) => b.food > a.food)
          .map((b) => ({ a, b, i, gain: b.food - a.food, loss: a.score - b.score })),
      )
      .sort(
        (a, b) => b.gain - a.gain || a.loss - b.loss || a.b.tile - b.b.tile || a.a.tile - b.a.tile,
      )[0];
    if (!swap) break;
    assigned[swap.i] = swap.b;
    options.splice(options.indexOf(swap.b), 1);
    if (swap.a !== unemployed) options.push(swap.a);
    food += swap.gain;
  }
  city.locked = locked.map(({ tile }) => tile).sort((a, b) => a - b);
  city.worked = [...locked, ...assigned]
    .filter((entry) => entry !== unemployed)
    .map(({ tile }) => tile)
    .sort((a, b) => a - b);
}

export function foodToGrow(ctx: RulesContext<Ruleset>, population: number) {
  const n = population - 1;
  return (
    10 *
    roundHalfUp(
      count(ctx, 'GROWTH_SCALE_PERCENT', 80) *
        (1000 * (count(ctx, 'GROWTH_BASE', 15) + count(ctx, 'GROWTH_PER_POP', 8) * n) +
          POW15_X1000[Math.min(n, POW15_X1000.length - 1)]!),
      100000,
    )
  );
}

function claimGrowthTiles(state: GameState, ctx: RulesContext<Ruleset>, city: City) {
  const at = (tile: number) => toAxial(tileOffset(tile, state.map.width));
  const center = at(city.tile);
  const radius = count(ctx, 'CLAIM_RADIUS', 4);
  const numClaims = count(ctx, 'GROWTH_CLAIM_TILES', 1);
  for (let claimed = 0; claimed < numClaims; claimed++) {
    const frontier = new Set<number>();
    for (const [tile, entry] of state.map.tiles.entries())
      if (entry.city === city.id)
        for (const adjacent of neighbours(state, tile)) frontier.add(adjacent);
    const candidate = [...frontier]
      .flatMap((tile) => {
        const entry = state.map.tiles[tile]!;
        const distance = hexDistance(center, at(tile));
        if (entry.owner !== null || distance > radius || state.world.camps[tile]) return [];
        const resource =
          entry.resource !== null && resourceVisible(state, ctx.rules, entry.resource, city.owner);
        const yields = tileYield(state, ctx, tile, city.owner);
        const score = kinds.reduce(
          (sum, kind, index) => sum + yields[kind].total * balancedGrowing[index]!,
          0,
        );
        return [{ tile, distance, resource, score }];
      })
      .sort(
        (a, b) =>
          a.distance - b.distance ||
          Number(b.resource) - Number(a.resource) ||
          b.score - a.score ||
          a.tile - b.tile,
      )[0];
    if (!candidate) break;
    const { tile } = candidate;
    state.map.tiles[tile]!.owner = city.owner;
    state.map.tiles[tile]!.city = city.id;
    ctx.requestRelocation(
      Object.values(state.units)
        .filter((unit) => unit.tile === tile)
        .map((unit) => unit.owner),
    );
    ctx.emit(
      { type: 'TileClaimed', city: city.id, tile, cause: 'growth' },
      { tiles: [tile], civs: [city.owner], global: false },
    );
  }
}

export function growCities(state: GameState, ctx: RulesContext<Ruleset>) {
  for (const city of Object.values(state.cities).sort((a, b) => a.owner - b.owner || a.id - b.id)) {
    const { food } = cityYields(state, ctx, city);
    const h = housingMultiplier(state, ctx, city);
    const cap = foodToGrow(ctx, city.population);
    city.food += food.total <= 0 ? food.total : Math.floor((food.total * h) / 100);
    const from = city.population;
    const scope = { tiles: [city.tile], civs: [city.owner], global: false };
    if (city.food < 0) {
      city.food = 0;
      if (from === 1) continue;
      city.population--;
      ctx.emit(
        {
          type: 'PopulationChanged',
          city: city.id,
          from,
          to: city.population,
          cause: 'starvation',
        },
        scope,
      );
      ctx.emit({ type: 'CityStarved', city: city.id, population: city.population }, scope);
    } else if (h === 0) {
      city.food = Math.min(city.food, cap - 1);
    } else if (city.food >= cap) {
      city.population++;
      city.food = Math.min(city.food - cap, foodToGrow(ctx, city.population) - 1);
      ctx.emit(
        { type: 'PopulationChanged', city: city.id, from, to: city.population, cause: 'growth' },
        scope,
      );
      ctx.emit({ type: 'CityGrew', city: city.id, population: city.population }, scope);
      claimGrowthTiles(state, ctx, city);
    }
  }
}
