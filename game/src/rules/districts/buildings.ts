import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { Effect, EffectProvider, EffectSource } from '#rules/effects/types.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { BuildingId, UnitTypeId } from '#rules/state/ids.ts';
import type { City, QueueItem } from '#rules/state/types.ts';
import { activeDistricts, baseDistrictType, districtActive } from './selectors.ts';
import type { District } from './slice.ts';

const family = (rules: Ruleset, id: string) => rules.records[id]?.replaces ?? id;

export function trainingExperience(
  state: Readonly<GameState>,
  rules: Ruleset,
  city: City,
  unit: UnitTypeId,
) {
  const { class: unitClass, domain } = rules.records[unit]!;
  if (typeof unitClass !== 'string' || rules.records[unitClass]?.military !== true) return 0;
  let bonus = 0;
  for (const { buildings } of activeDistricts(state, rules, city.id))
    for (const { id, pillaged } of buildings) {
      if (pillaged) continue;
      for (const { kind, scope, params, when } of (rules.records[id]?.effects ?? []) as Effect[])
        if (
          kind === 'xp.pct' &&
          scope === 'thisCity' &&
          !when.length &&
          (params.domain === undefined || params.domain === domain) &&
          typeof params.pct === 'number'
        )
          bonus += params.pct;
    }
  return bonus;
}

export const buildingTileEffects: EffectProvider = (state, { rules }, target) => {
  if (
    target.kind !== 'tile' ||
    typeof rules !== 'object' ||
    rules === null ||
    !('records' in rules) ||
    !('constants' in rules)
  )
    return [];
  const defs = rules as Ruleset;
  const tile = state.map.tiles[target.tile];
  if (!tile || tile.owner !== target.civ || tile.city === null) return [];
  const city = state.cities[tile.city];
  if (
    !city ||
    city.owner !== target.civ ||
    state.districts.byTile[target.tile] ||
    state.wonders.sites[target.tile] ||
    Object.values(state.wonders.built).some(({ tile }) => tile === target.tile)
  )
    return [];
  return activeDistricts(state, defs, city.id).flatMap(({ buildings }) =>
    buildings.flatMap(({ id, pillaged }) => {
      if (pillaged) return [];
      return ((defs.records[id]?.effects ?? []) as Effect[]).flatMap((effect) => {
        const { terrain, improvement, unimproved, yield: yieldKind, amount } = effect.params;
        if (
          effect.kind !== 'yield.perTile' ||
          effect.scope !== 'thisCity' ||
          typeof yieldKind !== 'string' ||
          typeof amount !== 'number' ||
          (terrain !== undefined && terrain !== tile.terrain) ||
          (improvement !== undefined && (improvement !== tile.improvement || tile.pillaged)) ||
          (unimproved === true && tile.improvement !== null)
        )
          return [];
        return [
          {
            effect: {
              kind: 'yield.flat',
              scope: 'thisTile',
              params: { yield: yieldKind, amount },
              when: effect.when,
            },
            source: { kind: 'building', id, civ: city.owner, city: city.id },
          },
        ];
      });
    }),
  );
};

export function areaBuildingEffects(state: Readonly<GameState>, rules: Ruleset, city: City) {
  const { width } = state.map;
  const center = toAxial(tileOffset(city.tile, width));
  const selected = new Map<BuildingId, { city: City['id']; distance: number; effects: Effect[] }>();
  for (const district of Object.values(state.districts.byTile)) {
    if (
      state.cities[district.city]?.owner !== city.owner ||
      !districtActive(state, rules, district)
    )
      continue;
    const distance = hexDistance(center, toAxial(tileOffset(district.tile, width)));
    for (const { id, pillaged } of district.buildings) {
      const aoe = rules.records[id]?.aoe as { range: number; effects: Effect[] } | null | undefined;
      if (pillaged || !aoe || distance > aoe.range) continue;
      const old = selected.get(id);
      if (
        !old ||
        distance < old.distance ||
        (distance === old.distance && district.city < old.city)
      )
        selected.set(id, { distance, city: district.city, effects: aoe.effects });
    }
  }
  return [...selected.entries()].flatMap(([id, source]) =>
    source.effects
      .filter(({ when }) => !when.length)
      .map((effect) => ({ id, city: source.city, effect })),
  );
}

export function buildingDistrict(
  state: Readonly<GameState>,
  rules: Ruleset,
  city: City,
  type: unknown,
) {
  return Object.values(state.districts.byTile).find(
    (district) => district.city === city.id && baseDistrictType(rules, district.type) === type,
  );
}

export function hasBuilding(
  state: Readonly<GameState>,
  rules: Ruleset,
  city: City,
  id: BuildingId,
) {
  return Object.values(state.districts.byTile).some(
    (district) =>
      district.city === city.id &&
      district.buildings.some((building) => family(rules, building.id) === family(rules, id)),
  );
}

export function canQueueBuilding(
  state: Readonly<GameState>,
  rules: Ruleset,
  city: City,
  id: BuildingId,
  earlier: readonly QueueItem[],
  allowBlocked = false,
) {
  const row = rules.records[id]!;
  const civ = state.civs[city.owner]?.civType;
  if (
    row.belief ||
    (row.civ && row.civ !== civ) ||
    (rules.order.bld ?? []).some(
      (other) => rules.records[other]?.replaces === id && rules.records[other]?.civ === civ,
    )
  )
    return false;
  const foundedOrQueued = (type: unknown) =>
    buildingDistrict(state, rules, city, type)?.complete ||
    earlier.some((item) => item.kind === 'district' && baseDistrictType(rules, item.id) === type);
  return (
    !hasBuilding(state, rules, city, id) &&
    (allowBlocked ||
      (foundedOrQueued(row.district) &&
        (!row.requiresDistrict || foundedOrQueued(row.requiresDistrict)) &&
        (!row.requires ||
          buildingDistrict(state, rules, city, row.district)?.buildings.some(
            (building) => family(rules, building.id) === row.requires,
          ) ||
          earlier.some(
            (item) => item.kind === 'building' && family(rules, item.id) === row.requires,
          ))))
  );
}

export function buildingTarget(
  state: Readonly<GameState>,
  rules: Ruleset,
  city: City,
  id: BuildingId,
) {
  const row = rules.records[id]!;
  const active = (type: unknown) => {
    const district = buildingDistrict(state, rules, city, type);
    return district && districtActive(state, rules, district) ? district : undefined;
  };
  const district = active(row.district);
  if (
    !district ||
    (row.requiresDistrict && !active(row.requiresDistrict)) ||
    (row.requires &&
      !district.buildings.some(
        (building) => !building.pillaged && family(rules, building.id) === row.requires,
      ))
  )
    return undefined;
  return district.tile;
}

export function appendBuilding(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  city: City,
  building: BuildingId,
) {
  const district = buildingDistrict(state, ctx.rules, city, ctx.rules.records[building]?.district)!;
  insertBuilding(state, district, building);
}

export function removePalace(state: GameState, city: City) {
  const district = state.districts.byTile[city.tile];
  if (district) district.buildings = district.buildings.filter(({ id }) => id !== 'bld.palace');
}

function insertBuilding(state: GameState, district: District, building: BuildingId) {
  district.buildings.push({
    id: building,
    builtAs: building,
    pillaged: false,
    turn: state.meta.turn,
  });
}

export function completeBuilding(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  city: City,
  district: District,
  building: BuildingId,
) {
  insertBuilding(state, district, building);
  ctx.emit(
    { type: 'BuildingCompleted', city: city.id, building, tile: district.tile },
    { tiles: [district.tile], civs: [city.owner], global: false },
  );
}

export function grantBuildings(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  target: City,
  effect: Effect,
  source: EffectSource,
) {
  const { buildings, cities, goldFallback } = effect.params;
  if (
    !Array.isArray(buildings) ||
    !buildings.length ||
    !cities ||
    typeof cities !== 'object' ||
    Array.isArray(cities)
  )
    return;
  const list = buildings.flatMap((entry) => {
    const id =
      typeof entry === 'string'
        ? entry
        : entry && typeof entry === 'object' && !Array.isArray(entry)
          ? entry.id
          : null;
    if (typeof id !== 'string' || !id.startsWith('bld.')) return [];
    const tech = typeof entry === 'object' && entry && !Array.isArray(entry) ? entry.tech : null;
    return [{ id: id as BuildingId, tech }];
  });
  if (list.length !== buildings.length) return;
  const targets = [target];
  if (cities.kind === 'targetAndNearest' && typeof cities.count === 'number') {
    const { width } = state.map;
    const center = toAxial(tileOffset(target.tile, width));
    targets.push(
      ...Object.values(state.cities)
        .filter(({ id, owner }) => id !== target.id && owner === target.owner)
        .map((city) => ({
          city,
          distance: hexDistance(center, toAxial(tileOffset(city.tile, width))),
        }))
        .sort((a, b) => a.distance - b.distance || a.city.id - b.city.id)
        .slice(0, Math.max(0, cities.count))
        .map(({ city }) => city),
    );
  } else if (cities.kind !== 'target') return;
  const { rules } = ctx;
  const known = state.tech.civs[target.owner]?.known ?? [];
  const civ = state.civs[target.owner]?.civType;
  for (const city of targets) {
    let added = false;
    for (const { id, tech } of list) {
      if (tech && !known.some((value) => value === tech)) continue;
      const replacement = (rules.order.bld ?? []).find(
        (candidate) =>
          rules.records[candidate]?.replaces === id && rules.records[candidate]?.civ === civ,
      );
      const building = (replacement ?? id) as BuildingId;
      const row = rules.records[building];
      if (!row || hasBuilding(state, rules, city, building)) continue;
      const district = buildingDistrict(state, rules, city, row.district);
      if (
        !district?.complete ||
        district.pillaged ||
        (row.requires &&
          !district.buildings.some((candidate) => family(rules, candidate.id) === row.requires))
      )
        continue;
      completeBuilding(state, ctx, city, district, building);
      added = true;
    }
    const cost = rules.records[list.at(-1)!.id]?.cost;
    if (!added && goldFallback === true && typeof cost === 'number') {
      const amount = cost * (rules.constants.GP?.GP_FALLBACK_GOLD_PER_PRODUCTION ?? 4);
      ctx.emit(
        {
          type: 'EffectGranted',
          target: { kind: 'civ', civ: city.owner },
          effect: { kind: 'gold', scope: 'civ', params: { amount }, when: [] },
          source,
        },
        { tiles: [], civs: [city.owner], global: false },
      );
    }
  }
}
