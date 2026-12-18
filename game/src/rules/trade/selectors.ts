import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { baseDistrictType, districtActive } from '#rules/districts/selectors.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { isImpassableTerrain } from '#rules/map/selectors.ts';
import type { CityId, CivId, DistrictTypeId, UnitId } from '#rules/state/ids.ts';
import { isVisible } from '#rules/visibility/selectors.ts';
import { tradeCapacity } from './capacity.ts';
import { cachedLegs, hostile, tradeDestination } from './paths.ts';
import type { RouteKnowledge } from './paths.ts';
import { routeYields } from './yields.ts';

export function routesBetween(state: Readonly<GameState>, a: CivId, b: CivId) {
  if (a === b || state.civs[a]?.kind !== 'major' || state.civs[b]?.kind !== 'major') return 0;
  return Object.values(state.trade.routes).filter(({ owner: from, destination }) => {
    const to = state.cities[destination]?.owner;
    return (from === a && to === b) || (from === b && to === a);
  }).length;
}

export function routeKnowledge(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: CivId) {
  const visible = (tile: number) => isVisible(ctx, civ, tile);
  const seen = state.civs[civ]?.seen ?? {};
  const cities = new Map<CityId, { id: CityId; owner: CivId; tile: number }>();
  const own = Object.values(state.cities).filter((city) => city.owner === civ);
  for (const city of own) cities.set(city.id, city);
  const types = new Map<CityId, DistrictTypeId[]>();
  function rememberDistrict(city: CityId, type: DistrictTypeId) {
    const list = types.get(city) ?? [];
    list.push(type);
    types.set(city, list);
  }
  for (const { id, owner, tile } of Object.values(state.cities))
    if (visible(tile)) cities.set(id, { id, owner, tile });
  for (const [index, entry] of Object.entries(seen)) {
    const tile = Number(index);
    if (visible(tile) || entry.city == null || entry.owner == null || entry.owner === civ) continue;
    if (entry.cityPopulation != null && !cities.has(entry.city))
      cities.set(entry.city, { id: entry.city, owner: entry.owner, tile });
    if (entry.district && entry.districtComplete) rememberDistrict(entry.city, entry.district);
  }
  for (const district of Object.values(state.districts.byTile))
    if (
      (visible(district.tile) || state.cities[district.city]?.owner === civ) &&
      districtActive(state, ctx.rules, district)
    )
      rememberDistrict(district.city, district.type);
  const ownerAt: RouteKnowledge['ownerAt'] = (tile) =>
    visible(tile) ? state.map.tiles[tile]?.owner : seen[tile]?.owner;
  const knowledge = {
    cities,
    ownerAt,
    passableAt(tile: number) {
      const row = state.map.tiles[tile];
      const memory = seen[tile];
      if (!row || (!visible(tile) && !memory)) return false;
      return !isImpassableTerrain(
        memory && !visible(tile) ? { ...row, feature: memory.feature } : row,
      );
    },
    harborAt(tile: number) {
      const owner = ownerAt(tile);
      if (owner == null || hostile(state, civ, owner)) return false;
      const district = visible(tile) ? state.districts.byTile[tile] : undefined;
      const memory = visible(tile) ? undefined : seen[tile];
      const type = district?.complete
        ? district.type
        : memory?.districtComplete
          ? memory.district
          : null;
      return type != null && baseDistrictType(ctx.rules, type) === 'dist.harbor';
    },
    districtTypes: (city: CityId) => types.get(city) ?? [],
  };
  return { knowledge, own };
}

export function routeOptions(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  trader: UnitId,
) {
  const unit = state.units[trader];
  const seat = state.civs[civ];
  if (unit?.owner !== civ || unit.type !== 'unit.trader' || seat?.kind !== 'major' || !seat.alive)
    return [];
  const routes = Object.values(state.trade.routes).filter(({ owner }) => owner === civ);
  const current = routes.find(({ trader: id }) => id === trader);
  const capacity = tradeCapacity(state, ctx, civ);
  if (!current && routes.length >= capacity) return [];
  const { own, knowledge } = routeKnowledge(state, ctx, civ);
  const legs = cachedLegs(state, ctx, civ, 'observed');
  const turn = state.meta.turn;
  return own.flatMap((origin) =>
    [...knowledge.cities.values()].flatMap((destination) => {
      const active = origin.id === current?.origin && destination.id === current.destination;
      if (!active && current && origin.id !== current.origin && routes.length > capacity) return [];
      const option = active
        ? { ok: true as const, path: current.path }
        : tradeDestination(
            state,
            ctx.rules,
            civ,
            origin.id,
            destination.id,
            undefined,
            knowledge,
            legs,
          );
      if (!option.ok) return [];
      const yields = routeYields(
        state,
        ctx,
        {
          id: -1,
          owner: civ,
          trader,
          origin: origin.id,
          destination: destination.id,
          path: option.path,
          started: turn,
          lockedUntil: turn,
          pathPos: 0,
          dir: 1,
        },
        knowledge,
      );
      return [
        {
          origin: origin.id,
          destination: destination.id,
          owner: destination.owner,
          population: origin.population,
          path: option.path,
          active,
          yields,
        },
      ];
    }),
  );
}
