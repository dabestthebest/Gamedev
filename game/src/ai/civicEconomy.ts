import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import {
  adjacency,
  amenitySurplus,
  aqueductHousing,
  areaBuildingEffects,
  buildingTarget,
  buildValue,
  cityHousing,
  cityYields,
  districtCost,
  districtEra,
  districtPlacement,
  goldBalance,
  goldPrice,
  growthState,
  isExplored,
  legalCommands,
  productionRemaining,
  specialistOptions,
  tilePrice,
  waterHousing,
} from '#rules/api.ts';
import type { AssumedSite, Command, DistrictTypeId, GameState, createContext } from '#rules/api.ts';
import { baseDistrictType } from '#rules/districts/selectors.ts';
import { cityPlanWeight } from './cityPlan.ts';

type Context = ReturnType<typeof createContext<Ruleset>>;
type City = GameState['cities'][number];
type Memory = GameState['ai'][number];
type Queue = Extract<Command, { type: 'SetQueue' }>;
type Building = Extract<Queue['items'][number], { kind: 'building' }>['id'];
type CivicEffect = { kind: string; scope: string; when: unknown[]; params: { amount?: number } };

export function manageCity(
  state: Readonly<GameState>,
  ctx: Context,
  city: City,
  focus: Memory['focus'],
  attempt: (command: Command) => boolean,
) {
  const civ = city.owner;
  const growth = growthState(state, ctx, city);
  const queue = city.queue[0];
  const victory = queue?.kind === 'project' && ctx.rules.records[queue.id]?.kind === 'victory';
  const next =
    cityYields(state, ctx, city).food.total < 0
      ? 'food'
      : growth !== 'growing' || victory
        ? 'production'
        : 'balanced';
  if (city.focus !== next) attempt({ type: 'SetCityFocus', civ, city: city.id, focus: next });

  const target =
    focus === 'science' ? 'dist.campus' : focus === 'culture' ? 'dist.theater_square' : null;
  const desired = new Map(
    growth === 'stopped' && !victory && target
      ? specialistOptions(state, ctx, city)
          .filter(
            ({ tile }) =>
              baseDistrictType(ctx.rules, state.districts.byTile[tile]!.type) === target,
          )
          .map(({ tile, slots }) => [tile, slots])
      : [],
  );
  for (const district of city.specialistLocks)
    if (!desired.has(district) || city.specialists[district] !== desired.get(district))
      attempt({ type: 'SetSpecialists', civ, city: city.id, district, count: -1 });
  for (const [district, count] of desired)
    if (!city.specialistLocks.includes(district) || city.specialists[district] !== count)
      attempt({ type: 'SetSpecialists', civ, city: city.id, district, count });
}

function buildingUtility(state: Readonly<GameState>, ctx: Context, city: City, id: Building) {
  const { AI } = ctx.rules.constants;
  const row = ctx.rules.records[id];
  const effects = row?.effects as CivicEffect[] | undefined;
  let housing = 0;
  let amenities = 0;
  for (const {
    kind,
    scope,
    when,
    params: { amount = 0 },
  } of effects ?? []) {
    if (scope !== 'thisCity' || when.length) continue;
    if (kind === 'housing.flat') housing += amount;
    if (kind === 'amenity.flat') amenities += amount;
  }
  const aoe = row?.aoe as { range: number; effects: CivicEffect[] } | null | undefined;
  const tile = aoe && buildingTarget(state, ctx.rules, city, id);
  const needed = (recipient: City) => Math.max(0, -amenitySurplus(state, ctx, recipient));
  let neededAmenities = Math.min(amenities, needed(city));
  if (aoe && tile != null) {
    const amount = aoe.effects.reduce(
      (total, effect) =>
        total +
        (effect.kind === 'amenity.flat' && effect.scope === 'citiesInRange' && !effect.when.length
          ? (effect.params.amount ?? 0)
          : 0),
      0,
    );
    const at = (index: number) => toAxial(tileOffset(index, state.map.width));
    const planned = Object.values(state.cities).flatMap((other) => {
      if (
        other.owner !== city.owner ||
        other.id === city.id ||
        !(
          other.queue.some((item) => item.kind === 'building' && item.id === id) ||
          (other.progress[`building:${id}`] ?? 0) > 0
        )
      )
        return [];
      const target = buildingTarget(state, ctx.rules, other, id);
      return target === undefined ? [] : [at(target)];
    });
    for (const recipient of Object.values(state.cities)) {
      if (
        recipient.owner !== city.owner ||
        hexDistance(at(tile), at(recipient.tile)) > aoe.range ||
        planned.some((source) => hexDistance(source, at(recipient.tile)) <= aoe.range) ||
        areaBuildingEffects(state, ctx.rules, recipient).some((effect) => effect.id === id)
      )
        continue;
      neededAmenities += Math.min(
        amount,
        Math.max(0, needed(recipient) - (recipient.id === city.id ? amenities : 0)),
      );
    }
  }
  const tight = city.population >= cityHousing(state, ctx, city) - 1;
  return (
    10 * neededAmenities * (AI?.AMENITY_VALUE ?? 6) +
    housing * (tight ? (AI?.HOUSING_VALUE_TIGHT ?? 4) : (AI?.HOUSING_VALUE_LOOSE ?? 1))
  );
}

function districtChoices(
  state: Readonly<GameState>,
  ctx: Context,
  city: City,
  plans: Memory['cityPlans'],
  focus: Memory['focus'],
) {
  const assumed: AssumedSite[] = Object.entries(plans).flatMap(([id, plan]) =>
    state.cities[Number(id)]?.owner === city.owner
      ? Object.entries(plan).flatMap(([key, kind]) => {
          const tile = Number(key);
          return state.districts.byTile[tile] ||
            state.wonders.sites[tile] ||
            Object.values(state.wonders.built).some((wonder) => wonder.tile === tile)
            ? []
            : [{ tile, kind }];
        })
      : [],
  );
  const aqueduct = growthState(state, ctx, city) === 'capped';
  const water = waterHousing(state, ctx, city.tile);
  const known = (tile: number) => isExplored(state, city.owner, tile);
  return Object.entries(plans[city.id] ?? {})
    .flatMap(([at, kind]) => {
      if (!kind.startsWith('dist.')) return [];
      const id = kind as DistrictTypeId;
      const tile = Number(at);
      const item = { kind: 'district' as const, id, tile };
      if (
        !known(tile) ||
        !districtPlacement(state, ctx, city, item, state.districts.byTile, { assumeOwned: true }).ok
      )
        return [];
      const nearby = assumed.filter((site) => site.tile !== tile);
      const plan = ctx.rules.records[id]?.plan as { minAdjacency?: number | null } | undefined;
      const needsDiscount =
        !state.districts.byTile[tile] &&
        plan?.minAdjacency != null &&
        adjacency(state, ctx, city.owner, id, tile, nearby, known).total < plan.minAdjacency;
      if (needsDiscount && !districtCost(state, ctx, city, id).discounted) return [];
      const priority = aqueduct && id === 'dist.aqueduct' && aqueductHousing(water) - water >= 2;
      const value =
        (ctx.rules.constants.AI?.DISTRICT_VALUE_SCALE ?? 2) *
        buildValue(
          state,
          ctx,
          city,
          id,
          tile,
          nearby,
          cityPlanWeight(state, ctx, city, id, focus),
          known,
        );
      return [{ item, priority, value, needsDiscount }];
    })
    .sort(
      (a, b) =>
        Number(b.priority) - Number(a.priority) ||
        b.value - a.value ||
        (ctx.rules.order.dist ?? []).indexOf(a.item.id) -
          (ctx.rules.order.dist ?? []).indexOf(b.item.id) ||
        a.item.tile - b.item.tile,
    );
}

export function planCityProduction(
  state: Readonly<GameState>,
  ctx: Context,
  cities: City[],
  plans: Memory['cityPlans'],
  focus: Memory['focus'],
  attempt: (command: Command | undefined) => boolean,
) {
  const civ = cities[0]?.owner;
  if (civ === undefined) return;
  const { AI } = ctx.rules.constants;
  const gold = () => state.civs[civ]!.gold;
  const max = AI?.AI_PURCHASES_PER_TURN ?? 2;
  let bought = 0;
  const clean = (city: City, item?: Queue['items'][number]) =>
    !(
      item?.kind === 'unit' &&
      item.id === 'unit.settler' &&
      amenitySurplus(state, ctx, city) <= -3
    );
  const queueOptions = () =>
    legalCommands(state, civ, ctx).filter(
      (command): command is Queue => command.type === 'SetQueue',
    );
  const bestBuilding = (city: City, options: Queue[]) =>
    options
      .flatMap((command) => {
        const item = command.items[0];
        return command.city === city.id && item?.kind === 'building'
          ? [{ command, value: buildingUtility(state, ctx, city, item.id) }]
          : [];
      })
      .sort((a, b) => b.value - a.value)[0];
  const districtWins = (pick: { priority: boolean; value: number }, buildingValue = 0) =>
    pick.priority || pick.value > buildingValue;
  const expense = goldBalance(state, ctx, civ)
    .parts.filter(({ value }) => value < 0)
    .reduce((sum, { value }) => sum - value, 0);
  const planned = cities
    .filter((city) => !city.queue[0] || !clean(city, city.queue[0]))
    .flatMap((city) =>
      districtChoices(state, ctx, city, plans, focus)
        .slice(0, 1)
        .map((pick) => ({ city, ...pick })),
    );
  for (const pick of planned.sort(
    (a, b) => Number(b.priority) - Number(a.priority) || b.value - a.value || a.city.id - b.city.id,
  )) {
    if (bought >= max) break;
    const { city, item, needsDiscount } = pick;
    if (
      state.map.tiles[item.tile]?.owner === null &&
      !city.captureChoice &&
      (!needsDiscount ||
        (districtCost(state, ctx, city, item.id).discounted &&
          districtWins(pick, bestBuilding(city, queueOptions())?.value))) &&
      gold() >=
        tilePrice(state, ctx, city, item.tile) + (AI?.TILE_BUY_UPKEEP_TURNS ?? 10) * expense &&
      attempt({ type: 'PurchaseTile', civ, city: city.id, tile: item.tile })
    ) {
      bought++;
      if (needsDiscount)
        attempt({ type: 'SetQueue', civ, city: city.id, items: [item], repeat: false });
    }
  }
  const reserve =
    10 *
    ((AI?.GOLD_RESERVE_BASE ?? 40) +
      (AI?.GOLD_RESERVE_PER_ERA ?? 15) * districtEra(state, ctx.rules, civ));
  const purchases = cities
    .flatMap((city) => {
      const item = city.queue[0];
      if (
        !item ||
        (item.kind !== 'unit' && item.kind !== 'building') ||
        !clean(city, item) ||
        ctx.rules.records[item.id]?.goldPurchase !== true
      )
        return [];
      const production = cityYields(state, ctx, city).production.total;
      if (production <= 0) return [];
      const turns = Math.max(
        1,
        Math.ceil((productionRemaining(state, ctx.rules, city, item) - city.overflow) / production),
      );
      if (turns < (AI?.PURCHASE_MIN_TURNS ?? 3)) return [];
      return [
        {
          city,
          item,
          turns,
          value: item.kind === 'building' ? buildingUtility(state, ctx, city, item.id) : 0,
        },
      ];
    })
    .sort((a, b) => b.value * a.turns - a.value * b.turns || a.city.id - b.city.id);
  for (const { city, item } of purchases) {
    if (bought >= max) break;
    if (
      gold() - goldPrice(state, ctx.rules, city, item) >= reserve &&
      attempt({ type: 'PurchaseItem', civ, city: city.id, item, currency: 'gold' })
    ) {
      bought++;
    }
  }
  const queues = queueOptions();
  for (const city of cities) {
    if (city.queue[0] && clean(city, city.queue[0])) continue;
    const options = queues.filter(({ city: id, items }) => id === city.id && clean(city, items[0]));
    const building = bestBuilding(city, options);
    const district = districtChoices(state, ctx, city, plans, focus).find(
      ({ item }) => state.map.tiles[item.tile]?.city === city.id,
    );
    if (
      district &&
      districtWins(district, building?.value) &&
      attempt({ type: 'SetQueue', civ, city: city.id, items: [district.item], repeat: false })
    )
      continue;
    attempt(
      building?.command ??
        options[0] ??
        (city.queue.length
          ? { type: 'SetQueue', civ, city: city.id, items: [], repeat: false }
          : undefined),
    );
  }
}
