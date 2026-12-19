import { POW15_X1000 } from '#core/_generated/tables.ts';
import { pctOf, roundHalfUp } from '#core/fixed.ts';
import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameEvent, GameState } from '#rules/_generated/registry.ts';
import { areaBuildingEffects } from '#rules/districts/buildings.ts';
import { districtProject, projectActive, projectProduction } from '#rules/districts/projects.ts';
import { baseDistrictType, cityAdjacency } from '#rules/districts/selectors.ts';
import { conditionEvaluators, effectAppliers } from '#rules/effects/_generated/kinds.ts';
import { collectEffects } from '#rules/effects/collect.ts';
import type { Effect } from '#rules/effects/types.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { hasFreshWater, isCoastal, isWorkable, landmassSize } from '#rules/map/selectors.ts';
import type { City } from '#rules/state/types.ts';
import { breakdown, breakdownPart, tileYield } from '#rules/tiles/selectors.ts';
import { amenities } from './amenities.ts';
import { claimTiles } from './borders.ts';
import { unitItemClass } from './production.ts';
import {
  activeBuildings,
  activeDistricts,
  specialistOptions,
  specialistYield,
} from './specialists.ts';

const kinds = ['food', 'production', 'gold', 'science', 'culture', 'faith'] as const;
const balancedGrowing = [6, 6, 3, 4, 4, 3] as const;
const count = (ctx: RulesContext<Ruleset>, key: string, fallback: number) =>
  ctx.rules.constants.CITY?.[key] ?? fallback;
const citizensEat = (ctx: RulesContext<Ruleset>, city: City) =>
  city.population * count(ctx, 'FOOD_PER_CITIZEN', 20);

function buildingEffects(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, city: City) {
  const local = activeBuildings(state, ctx.rules, city).flatMap(({ id }) =>
    ((ctx.rules.records[id]?.effects ?? []) as Effect[])
      .filter((effect) => effect.scope === 'thisCity')
      .map((effect) => ({ id, effect, city: city.id })),
  );
  return [...local, ...areaBuildingEffects(state, ctx.rules, city)].sort((a, b) =>
    a.id < b.id ? -1 : Number(a.id !== b.id),
  );
}

export function centerYields(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: Pick<City, 'tile' | 'owner'>,
  fog?: Parameters<typeof tileYield>[5],
) {
  const source = tileYield(state, ctx, city.tile, city.owner, 'cityCenter', fog);
  return {
    food: Math.max(source.food.total, count(ctx, 'CITY_CENTER_MIN_FOOD', 20)),
    production: Math.max(source.production.total, count(ctx, 'CITY_CENTER_MIN_PRODUCTION', 10)),
    gold: source.gold.total + count(ctx, 'CITY_CENTER_GOLD', 10),
    science: source.science.total,
    culture: source.culture.total,
    faith: source.faith.total,
  };
}

function cityYieldEffects(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, city: City) {
  const item = city.queue[0];
  const itemClass =
    item?.kind === 'unit' ? unitItemClass(ctx.rules, item.id) : (item?.kind ?? null);
  return collectEffects(
    state,
    ctx,
    { kind: 'city', city: city.id },
    {
      content: () => [
        ...buildingEffects(state, ctx, city).map(({ id, effect, city: sourceCity }) => ({
          effect,
          source: { kind: 'building' as const, id, civ: city.owner, city: sourceCity },
        })),
        ...activeDistricts(state, ctx.rules, city).flatMap(({ type }) =>
          ((ctx.rules.records[type]?.effects ?? []) as Effect[])
            .filter(({ kind, scope }) => kind === 'yield.flat' && scope === 'thisCity')
            .map((effect) => ({
              effect,
              source: { kind: 'district' as const, id: type, civ: city.owner, city: city.id },
            })),
        ),
      ],
      providers: ctx.providedEffects ? [ctx.providedEffects] : [],
      testCondition: ({ kind, params }) =>
        (kind === 'owner.controller' &&
          conditionEvaluators['owner.controller'](params.is, state.civs[city.owner])) ||
        (kind === 'city.producing' &&
          Array.isArray(params.classes) &&
          conditionEvaluators['city.producing'](params.classes, itemClass)) ||
        (kind === 'city.offHomeLandmass' && offHomeLandmass(state, ctx.rules, city)),
    },
  );
}

function offHomeLandmass(state: Readonly<GameState>, rules: Ruleset, city: City) {
  const original = state.civs[city.owner]?.originalCapital;
  const capital = original == null ? undefined : state.cities[original];
  const { landmass } = state.map.tiles[city.tile]!;
  return conditionEvaluators['city.offHomeLandmass'](
    landmass,
    capital && state.map.tiles[capital.tile]!.landmass,
    landmassSize(state, landmass),
    rules.constants.TECH?.EUREKA_CONTINENT_MIN_TILES ?? 30,
  );
}

function flatCityYields(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  effects: ReturnType<typeof cityYieldEffects>,
  adjacency?: ReturnType<typeof cityAdjacency>,
) {
  const parts: Partial<Record<(typeof kinds)[number], ReturnType<typeof breakdownPart>[]>> = {};
  let completedWonders: number | undefined;
  for (const { effect, source } of effects) {
    const { yield: kind, amount, per } = effect.params;
    const match = kinds.find((yieldKind) => yieldKind === kind);
    if (!match) continue;
    let value: number;
    if (effect.kind === 'yield.fromAdjacency') {
      const { district, pct } = effect.params;
      if (typeof district !== 'string') continue;
      adjacency ??= cityAdjacency(state, ctx, city.id);
      const actual =
        adjacency.find(
          ({ part }) =>
            part.label === district || baseDistrictType(ctx.rules, part.label) === district,
        )?.part.value ?? 0;
      value = effectAppliers['yield.fromAdjacency'](
        { pct: typeof pct === 'number' ? pct : undefined },
        actual,
      );
      if (value === 0) continue;
    } else if (typeof amount !== 'number') continue;
    else if (effect.kind === 'yield.flat') value = amount;
    else if (effect.kind === 'yield.perPopulation' && typeof per === 'number' && per > 0)
      value = effectAppliers['yield.perPopulation']({ amount, per }, city.population);
    else if (effect.kind === 'yield.perWonder') {
      completedWonders ??= Object.values(state.wonders.built).filter(
        (wonder) => wonder.city === city.id,
      ).length;
      value = effectAppliers['yield.perWonder']({ amount }, completedWonders);
    } else continue;
    const part = breakdownPart(source.id, value, 'add', source);
    if (source.kind === 'cityState' && source.civ !== null && effect.kind === 'yield.flat') {
      part.label = 'BD_CITY_STATE_ENVOYS';
      part.params = {
        cityState: source.id,
        count: state.cityStates.states[source.civ]?.envoys[city.owner] ?? 0,
      };
    }
    (parts[match] ??= []).push(part);
  }
  return parts;
}

export function cityYields(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, city: City) {
  const center = centerYields(state, ctx, city);
  const worked = city.worked.map((tile) => tileYield(state, ctx, tile, city.owner));
  const adjacency = cityAdjacency(state, ctx, city.id);
  const effects = cityYieldEffects(state, ctx, city);
  const flat = flatCityYields(state, ctx, city, effects, adjacency);
  const item = city.queue[0];
  const project =
    item?.kind === 'project' &&
    !city.captureChoice &&
    projectActive(state, ctx.rules, city, item.id) &&
    !ctx.itemGate(state, ctx, city.id, item, 'complete')
      ? districtProject(ctx.rules, item.id)
      : undefined;
  const amenity = amenities(state, ctx, city);
  const unemployed = Math.max(
    0,
    city.population -
      city.worked.length -
      Object.values(city.specialists).reduce((sum, n) => sum + n, 0),
  );
  function amount(kind: (typeof kinds)[number], labor = 0) {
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
    for (const [tile, n] of Object.entries(city.specialists)) {
      const value = n * specialistYield(state, ctx, city, Number(tile), kind);
      if (value) parts.push(breakdownPart('BD_CITY_SPECIALISTS', value));
    }
    if (kind === 'science')
      parts.push(
        breakdownPart('BD_CITY_POPULATION', city.population * count(ctx, 'SCIENCE_PER_CITIZEN', 5)),
      );
    parts.push(...(flat[kind] ?? []));
    for (const { yieldKind, part } of adjacency) if (yieldKind === kind) parts.push(part);
    if (project?.yieldKind === kind)
      parts.push(breakdownPart(project.id, Math.floor((labor * project.yieldPct) / 100), 'add'));
    const base = breakdown('T10', parts).total;
    let rateSum = 0;
    const appendRate = (
      label: string,
      rate: number,
      source: NonNullable<ReturnType<typeof breakdownPart>['source']>,
    ) => {
      const prior = pctOf(base, rateSum);
      rateSum += rate;
      const part = breakdownPart(label, pctOf(base, rateSum) - prior, 'add', source);
      if (source.kind === 'difficulty') part.params.difficulty = source.id;
      parts.push(part);
    };
    for (const { effect, source } of effects) {
      if (effect.params.yield !== kind) continue;
      const { pct, each, max, count } = effect.params;
      const rate =
        effect.kind === 'yield.pct' && typeof pct === 'number'
          ? pct
          : effect.kind === 'yield.pctPerCount' &&
              typeof each === 'number' &&
              typeof max === 'number' &&
              count === 'greatPeopleRecruited'
            ? effectAppliers['yield.pctPerCount'](
                each,
                max,
                state.greatPeople.recruited[city.owner] ?? 0,
              )
            : 0;
      if (rate)
        appendRate(
          source.kind === 'loyalty'
            ? 'BD_LOY_YIELD'
            : source.kind === 'difficulty'
              ? 'BD_DIFFICULTY'
              : source.id,
          rate,
          source,
        );
    }
    if (kind === 'food') parts.push(breakdownPart('BD_CITY_EATEN', -citizensEat(ctx, city), 'add'));
    else if (amenity.yield)
      appendRate('BD_CITY_AMENITIES', amenity.yield, {
        kind: 'amenities',
        id: 'amenities',
        civ: city.owner,
        city: city.id,
      });
    const total = breakdown('T10', parts).total;
    if (kind !== 'food' && total < 0) parts.push(breakdownPart('clamp', -total, 'clamp'));
    return breakdown('T10', parts);
  }
  const production = amount('production');
  const labor = project ? projectProduction(state, ctx, city, project.id, production.total) : 0;
  return {
    food: amount('food', labor),
    production,
    gold: amount('gold', labor),
    science: amount('science', labor),
    culture: amount('culture', labor),
    faith: amount('faith', labor),
  };
}

export function waterHousing(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  tile: City['tile'],
  view?: Parameters<typeof hasFreshWater>[2],
) {
  if (hasFreshWater(state, tile, view)) return count(ctx, 'HOUSING_FRESH_WATER', 5);
  if (isCoastal(state, tile, view)) return count(ctx, 'HOUSING_COASTAL', 3);
  return count(ctx, 'HOUSING_NO_WATER', 2);
}

export function cityHousing(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, city: City) {
  const water = waterHousing(state, ctx, city.tile);
  const aqueduct = activeDistricts(state, ctx.rules, city).some(
    ({ type }) => type === 'dist.aqueduct',
  );
  const improvements = state.map.tiles.reduce((sum, tile) => {
    const housing =
      tile.city === city.id &&
      !tile.pillaged &&
      tile.improvement &&
      ctx.rules.records[tile.improvement]?.housing;
    return typeof housing === 'number' ? sum + housing : sum;
  }, 0);
  const effects = [
    ...buildingEffects(state, ctx, city),
    ...(ctx.providedEffects?.(state, ctx, { kind: 'city', city: city.id }) ?? []),
  ];
  const flat = effects.reduce(
    (sum, { effect }) =>
      effect.kind === 'housing.flat' &&
      effect.when.every(({ kind }) => kind === 'coastal' && isCoastal(state, city.tile)) &&
      typeof effect.params.amount === 'number'
        ? sum + effect.params.amount
        : sum,
    0,
  );
  return (aqueduct ? aqueductHousing(water) : water) + Math.floor((improvements + flat) / 10);
}

export const aqueductHousing = (water: number) => Math.max(water + 2, 6);

export function housingMultiplier(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
) {
  const housing = cityHousing(state, ctx, city);
  return city.population < housing
    ? 100
    : city.population <= housing + count(ctx, 'HOUSING_CAPPED_BAND', 3)
      ? 25
      : 0;
}

function loyaltyGrowth(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, city: City) {
  return (ctx.providedEffects?.(state, ctx, { kind: 'city', city: city.id }) ?? []).reduce(
    (lowest, { effect }) =>
      effect.kind === 'loyalty.growthPct' &&
      !effect.when.length &&
      typeof effect.params.pct === 'number'
        ? Math.min(lowest, effectAppliers['loyalty.growthPct']({ pct: effect.params.pct }))
        : lowest,
    100,
  );
}

export function growthState(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, city: City) {
  const housing =
    amenities(state, ctx, city).unrest || loyaltyGrowth(state, ctx, city) === 0
      ? 0
      : housingMultiplier(state, ctx, city);
  return housing === 0 ? 'stopped' : housing === 25 ? 'capped' : 'growing';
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
  const growth = growthState(state, ctx, city);
  const h = growth === 'growing' ? 100 : growth === 'capped' ? 25 : 0;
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
  const defined = (tile: number, values: number[], kind: 'tile' | 'specialist' | 'unemployed') => ({
    tile,
    kind,
    food: values[0]!,
    total: values.reduce((sum, n) => sum + n, 0),
    score: values.reduce((sum, n, i) => sum + n * weights[i]!, 0),
  });
  const rank = (a: ReturnType<typeof defined>, b: ReturnType<typeof defined>) =>
    b.score - a.score ||
    b.total - a.total ||
    Number(a.kind === 'specialist') - Number(b.kind === 'specialist') ||
    a.tile - b.tile;
  const tiles = state.map.tiles
    .flatMap((_, tile) => {
      if (!canWork(state, city, tile)) return [];
      const yields = tileYield(state, ctx, tile, city.owner);
      return [
        defined(
          tile,
          kinds.map((kind) => yields[kind].total),
          'tile',
        ),
      ];
    })
    .sort(rank);
  const locked = tiles.filter(({ tile }) => city.locked.includes(tile));
  const districts = specialistOptions(state, ctx, city);
  const lockedCounts = Object.fromEntries(
    city.specialistLocks.map((tile) => [
      tile,
      Math.min(
        city.specialists[tile] ?? 0,
        districts.find((district) => district.tile === tile)?.slots ?? 0,
      ),
    ]),
  );
  let excess =
    locked.length + Object.values(lockedCounts).reduce((sum, n) => sum + n, 0) - city.population;
  for (const tile of [...city.specialistLocks].reverse()) {
    if (excess <= 0) break;
    const remove = Math.min(excess, lockedCounts[tile]!);
    lockedCounts[tile]! -= remove;
    excess -= remove;
  }
  while (excess > 0) {
    const worst = [...locked].sort((a, b) => b.score - a.score || a.tile - b.tile).at(-1)!;
    locked.splice(locked.indexOf(worst), 1);
    excess--;
  }
  const options = tiles.filter((entry) => !locked.includes(entry));
  const lockedTiles = locked.map(({ tile }) => tile);
  for (const { tile, slots } of districts) {
    const entry = defined(
      tile,
      kinds.map((kind) => specialistYield(state, ctx, city, tile, kind)),
      'specialist',
    );
    if (Object.hasOwn(lockedCounts, tile)) {
      for (let i = 0; i < lockedCounts[tile]!; i++) locked.push(entry);
    } else {
      for (let i = 0; i < slots; i++) options.push(entry);
    }
  }
  options.sort(rank);
  const unemployed = defined(
    Number.MAX_SAFE_INTEGER,
    [0, count(ctx, 'UNEMPLOYED_PRODUCTION', 10), 0, 0, 0, 0],
    'unemployed',
  );
  const assigned = Array.from({ length: city.population - locked.length }, () =>
    options[0] && options[0].score >= unemployed.score ? options.shift()! : unemployed,
  );
  let food =
    centerYields(state, ctx, city).food -
    citizensEat(ctx, city) +
    (flatCityYields(state, ctx, city, cityYieldEffects(state, ctx, city)).food ?? []).reduce(
      (sum, part) => sum + part.value,
      0,
    ) +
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
  city.locked = lockedTiles.sort((a, b) => a - b);
  const chosen = [...locked, ...assigned];
  city.worked = chosen
    .filter((entry) => entry.kind === 'tile')
    .map(({ tile }) => tile)
    .sort((a, b) => a - b);
  city.specialists = chosen.reduce<City['specialists']>((out, entry) => {
    if (entry.kind === 'specialist') out[entry.tile] = (out[entry.tile] ?? 0) + 1;
    return out;
  }, {});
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

export function setPopulation(
  _state: GameState,
  ctx: RulesContext<Ruleset>,
  city: City,
  population: number,
  cause: Extract<GameEvent, { type: 'PopulationChanged' }>['cause'],
) {
  const from = city.population;
  const to = Math.max(1, population);
  if (to === from) return;
  city.population = to;
  city.food = Math.min(city.food, foodToGrow(ctx, to) - 1);
  ctx.emit(
    { type: 'PopulationChanged', city: city.id, from, to, cause },
    { tiles: [city.tile], civs: [city.owner], global: false },
  );
}

export function grantPopulation(state: GameState, ctx: RulesContext<Ruleset>, city: City) {
  setPopulation(state, ctx, city, city.population + 1, 'grant');
  ctx.emit(
    { type: 'CityGrew', city: city.id, population: city.population },
    { tiles: [city.tile], civs: [city.owner], global: false },
  );
  claimTiles(state, ctx, city, 1, 'reward');
}

function foodGrowth(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, city: City) {
  const { food } = cityYields(state, ctx, city);
  const amenity = amenities(state, ctx, city);
  const h = amenity.unrest ? 0 : housingMultiplier(state, ctx, city);
  const loyalty = loyaltyGrowth(state, ctx, city);
  const growth = [
    ...buildingEffects(state, ctx, city),
    ...(ctx.providedEffects?.(state, ctx, { kind: 'city', city: city.id }) ?? []),
  ].reduce(
    (sum, { effect }) =>
      effect.kind === 'growth.pct' &&
      effect.when.every(
        ({ kind, params }) =>
          kind === 'owner.controller' &&
          conditionEvaluators['owner.controller'](params.is, state.civs[city.owner]),
      ) &&
      typeof effect.params.pct === 'number'
        ? sum + effectAppliers['growth.pct']({ pct: effect.params.pct })
        : sum,
    amenity.growth,
  );
  const delta =
    food.total <= 0
      ? food.total
      : pctOf(pctOf(Math.max(0, pctOf(food.total, 100 + growth)), h), loyalty);
  return { delta, stopped: h === 0 || loyalty === 0 };
}

export function growthTurns(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, city: City) {
  const { delta, stopped } = foodGrowth(state, ctx, city);
  return !stopped && delta > 0
    ? Math.max(1, Math.ceil((foodToGrow(ctx, city.population) - city.food) / delta))
    : null;
}

export function growCities(state: GameState, ctx: RulesContext<Ruleset>) {
  for (const city of Object.values(state.cities).sort((a, b) => a.owner - b.owner || a.id - b.id)) {
    const { delta, stopped } = foodGrowth(state, ctx, city);
    const cap = foodToGrow(ctx, city.population);
    city.food += delta;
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
    } else if (stopped) {
      city.food = Math.min(city.food, cap - 1);
    } else if (city.food >= cap) {
      city.population++;
      city.food = Math.min(city.food - cap, foodToGrow(ctx, city.population) - 1);
      ctx.emit(
        { type: 'PopulationChanged', city: city.id, from, to: city.population, cause: 'growth' },
        scope,
      );
      ctx.emit({ type: 'CityGrew', city: city.id, population: city.population }, scope);
      claimTiles(state, ctx, city, count(ctx, 'GROWTH_CLAIM_TILES', 1), 'growth');
    }
  }
}
