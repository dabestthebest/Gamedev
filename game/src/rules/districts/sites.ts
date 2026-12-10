import { round5T10 } from '#core/fixed.ts';
import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext, Validation } from '#rules/engine/types.ts';
import { hasRiver, isLand, isPassableLand, neighbours } from '#rules/map/selectors.ts';
import type { DistrictTypeId, TechId } from '#rules/state/ids.ts';
import type { City, QueueItem } from '#rules/state/types.ts';
import { knowsTech } from '#rules/tech/selectors.ts';
import { breakdown, breakdownPart, resourceVisible } from '#rules/tiles/selectors.ts';
import { addRoad } from '#rules/tiles/roads.ts';
import { clearTileForSite, removableFeatureAbility } from '#rules/tiles/sites.ts';
import { unitSlot } from '#rules/units/placement.ts';
import { adjacency } from './selectors.ts';
import type { District } from './slice.ts';

export type DistrictItem = Extract<QueueItem, { kind: 'district' }>;

export function clearPins(state: GameState, tile: TileIndex) {
  for (const pins of Object.values(state.districts.pins)) delete pins[tile];
}

export function createCityCenter(state: GameState, city: City, tile: TileIndex) {
  state.districts.byTile[tile] = {
    tile,
    city: city.id,
    type: 'dist.city_center',
    builtAs: 'dist.city_center',
    complete: true,
    progress: 0,
    cost: 0,
    pillaged: false,
    hp: 0,
    strikeTurn: null,
    buildings: [],
  };
  clearPins(state, tile);
}

export function setSiteProgress(state: GameState, tile: TileIndex, progress: number) {
  state.districts.byTile[tile]!.progress = Math.max(0, progress);
}

export function completeDistrict(state: GameState, ctx: RulesContext<Ruleset>, tile: TileIndex) {
  const site = state.districts.byTile[tile]!;
  site.complete = true;
  const civ = state.cities[site.city]!.owner;
  const hasAdjacency = !!ctx.rules.records[site.type]?.adjacencyYield;
  ctx.emit(
    {
      type: 'DistrictCompleted',
      city: site.city,
      district: site.type,
      tile,
      ...(hasAdjacency ? { adjacency: adjacency(state, ctx, civ, site.type, tile).total } : {}),
    },
    { tiles: [tile], civs: [civ], global: false },
  );
}

const baseType = (rules: Ruleset, id: DistrictTypeId) => {
  const replaces = rules.records[id]?.replaces;
  return typeof replaces === 'string' ? replaces : id;
};
const specialty = (rules: Ruleset, id: DistrictTypeId) => rules.records[id]?.specialty === true;
const refusal = (reason: string) => ({ ok: false as const, reason, params: {} });
export function districtAvailable(
  state: Readonly<GameState>,
  rules: Ruleset,
  city: City,
  id: DistrictTypeId,
  planning = false,
) {
  const row = rules.records[id];
  const owner = state.civs[city.owner];
  const kind = rules.cityStates?.[owner?.cityStateType ?? '']?.type;
  if (
    !row ||
    id === 'dist.city_center' ||
    (owner?.kind === 'cityState'
      ? rules.cityStateKinds?.[String(kind)]?.district !== id
      : !planning && owner?.kind !== 'major') ||
    (row.civ != null && row.civ !== state.civs[city.owner]?.civType)
  )
    return false;
  return (
    (row.tech == null || knowsTech(state, city.owner, row.tech as TechId)) &&
    !(rules.order.dist ?? []).some((other) => {
      const replacement = rules.records[other];
      return replacement?.replaces === id && replacement.civ === state.civs[city.owner]?.civType;
    })
  );
}

export function militaryOccupies(
  state: Readonly<GameState>,
  rules: Ruleset,
  city: City,
  tile: TileIndex,
) {
  return Object.values(state.units).some((unit) => {
    const a = unit.owner;
    const b = city.owner;
    return (
      unit.tile === tile &&
      a !== b &&
      ['military', 'ship'].includes(unitSlot(rules, unit.type)) &&
      (state.civs[a]?.kind === 'barbarian' ||
        state.civs[a]?.kind === 'freeCities' ||
        state.diplomacy.pairs[`${Math.min(a, b)}:${Math.max(a, b)}`]?.status === 'war')
    );
  });
}

export function districtEra(state: Readonly<GameState>, rules: Ruleset, owner: City['owner']) {
  if (state.civs[owner]?.kind === 'cityState')
    return Number(rules.records[state.eras.world]?.eraIndex ?? 0);
  return (state.tech.civs[owner]?.known ?? []).reduce((highest, tech) => {
    const eraId = rules.records[tech]?.era;
    const index = typeof eraId === 'string' ? rules.records[eraId]?.eraIndex : undefined;
    return typeof index === 'number' ? Math.max(highest, index) : highest;
  }, 0);
}

export function districtCost(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  id: DistrictTypeId,
  districts: readonly District[] = Object.values(state.districts.byTile),
) {
  const { rules } = ctx;
  const row = rules.records[id]!;
  const era = districtEra(state, rules, city.owner);
  const constants = rules.constants.DIST;
  const types = new Set(
    (rules.order.dist ?? [])
      .map((type) => type as DistrictTypeId)
      .filter((type) => specialty(rules, type) && districtAvailable(state, rules, city, type))
      .map((type) => baseType(rules, type)),
  );
  const owned = districts.filter(
    (d) => state.cities[d.city]?.owner === city.owner && specialty(rules, d.type),
  );
  const complete = owned.filter((d) => d.complete).length;
  const base = baseType(rules, id);
  const count = owned.filter((d) => baseType(rules, d.type) === base).length;
  const discounted =
    specialty(rules, id) &&
    types.size > 0 &&
    complete >= types.size &&
    count * types.size < complete;
  const scale = (value: number, percent: number) => round5T10(Math.floor((value * percent) / 100));
  let cost = scale(row.baseCost as number, 100 + (constants?.DIST_ERA_STEP_PCT ?? 60) * era);
  const parts = [breakdownPart('district.base', cost)];
  const change = (label: string, amount: number) => {
    if (amount !== cost) parts.push(breakdownPart(label, amount - cost, 'add'));
    cost = amount;
  };
  if (discounted)
    change('district.discount', scale(cost, 100 - (constants?.DIST_DISCOUNT_PCT ?? 40)));
  if (row.replaces)
    change('district.unique', scale(cost, constants?.UNIQUE_DISTRICT_COST_PCT ?? 50));
  const effects = (ctx.providedEffects?.(state, ctx, { kind: 'city', city: city.id }) ?? [])
    .map(({ effect }) => effect)
    .filter(
      ({ kind, when, params }) =>
        kind === 'cost.pct' &&
        when.length === 0 &&
        params.class === 'district' &&
        params.currency === 'production' &&
        (params.district === undefined ||
          (Array.isArray(params.district) && params.district.includes(base))),
    );
  if (effects.length)
    change(
      'district.effects',
      Math.max(
        50,
        scale(
          cost,
          100 +
            effects.reduce(
              (total, { params }) => total + (typeof params.pct === 'number' ? params.pct : 0),
              0,
            ),
        ),
      ),
    );
  return { ...breakdown('T10', parts), discounted };
}

export function districtCapacity(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  districts: readonly District[] = Object.values(state.districts.byTile),
) {
  const { rules } = ctx;
  const used = districts.filter((d) => d.city === city.id && specialty(rules, d.type)).length;
  const first = rules.constants.DIST?.DIST_CAP_FIRST ?? 1;
  const step = rules.constants.DIST?.DIST_CAP_POP_STEP ?? 3;
  const extra = (ctx.providedEffects?.(state, ctx, { kind: 'city', city: city.id }) ?? []).reduce(
    (total, { effect }) =>
      total +
      (effect.kind === 'district.capacity' &&
      effect.when.length === 0 &&
      typeof effect.params.amount === 'number'
        ? effect.params.amount
        : 0),
    0,
  );
  const max = first + Math.floor((city.population - 1) / step) + extra;
  return { used, max, nextAtPop: step * (Math.max(used, max) - extra - first + 1) + 1 };
}

export function districtPlacement(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  { id, tile }: DistrictItem,
  districts: Readonly<Record<TileIndex, District>>,
  { assumeOwned = false } = {},
): Validation {
  const { rules } = ctx;
  const existing = districts[tile];
  if (existing?.city === city.id && existing.type === id)
    return existing.complete ? refusal('ERR_DIST_ALREADY_COMPLETE') : { ok: true };
  if (!districtAvailable(state, rules, city, id)) return refusal('ERR_DIST_NOT_UNLOCKED');
  const owned = Object.values(districts).filter((d) => d.city === city.id);
  if (owned.some((d) => baseType(rules, d.type) === baseType(rules, id)))
    return refusal('ERR_DIST_TYPE_LIMIT');
  if (specialty(rules, id)) {
    const capacity = districtCapacity(state, ctx, city, owned);
    if (capacity.used >= capacity.max)
      return {
        ok: false,
        reason: 'ERR_DIST_CAPACITY',
        params: capacity,
      };
  }

  return districtSiteTerrain(state, ctx, city, { id, tile }, districts, { assumeOwned });
}

export function districtSiteTerrain(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  { id, tile }: Pick<DistrictItem, 'id' | 'tile'>,
  districts: Readonly<Record<TileIndex, District>>,
  opts?: { assumeOwned: boolean },
): Validation {
  const { rules } = ctx;
  const ground = siteTile(state, ctx, city, tile, districts, opts);
  if (!ground.ok) return ground;
  const { tile: t, distance, adjacent } = ground;
  const placement = rules.records[id]?.placement as Record<string, unknown> | undefined;
  const terrain =
    placement?.domain === 'water'
      ? Array.isArray(placement.waterTerrains) &&
        placement.waterTerrains.includes(t.terrain) &&
        adjacent.some((n) => isLand(state, n))
      : isPassableLand(state, tile);
  if (!terrain || (placement?.hillsOnly === true && t.relief !== 'hills'))
    return refusal('ERR_DIST_TERRAIN');
  if (placement?.notAdjacentOwnCenter === true && distance === 1)
    return refusal('ERR_DIST_ENCAMPMENT_ADJACENT');
  if (
    (placement?.adjacentOwnCenter === true && distance !== 1) ||
    (placement?.freshWater === true &&
      !hasRiver(state, tile) &&
      !adjacent.some((n) => {
        const neighbour = state.map.tiles[n]!;
        return (
          neighbour.terrain === 'ter.lake' ||
          neighbour.feature === 'feat.oasis' ||
          neighbour.relief === 'mountain'
        );
      }))
  )
    return refusal('ERR_DIST_AQUEDUCT_SITE');
  return { ok: true };
}

export function siteTile(
  state: Readonly<GameState>,
  { rules }: RulesContext<Ruleset>,
  city: City,
  tile: TileIndex,
  districts: Readonly<Record<TileIndex, District>>,
  { assumeOwned = false } = {},
) {
  const t = state.map.tiles[tile];
  if (!t || tile === city.tile) return refusal('ERR_DIST_RANGE');
  const distance = hexDistance(
    toAxial(tileOffset(city.tile, state.map.width)),
    toAxial(tileOffset(tile, state.map.width)),
  );
  if (distance > (rules.constants.DIST?.DIST_PLACE_RADIUS ?? 3)) return refusal('ERR_DIST_RANGE');
  if (
    t.city !== city.id &&
    !(
      assumeOwned &&
      t.owner === null &&
      !state.world.camps[tile] &&
      neighbours(state, tile).some((index) => state.map.tiles[index]!.city === city.id)
    )
  )
    return refusal('ERR_DIST_NOT_OWNED');
  if (
    districts[tile] ||
    t.naturalWonder ||
    state.world.villages.includes(tile) ||
    state.wonders.sites[tile] ||
    Object.values(state.wonders.built).some((w) => w.tile === tile)
  )
    return refusal('ERR_DIST_OCCUPIED_TILE');
  const adjacent = neighbours(state, tile);
  if (
    Object.values(state.cities).some(
      (other) => other.id !== city.id && adjacent.includes(other.tile),
    )
  )
    return refusal('ERR_DIST_NEAR_OTHER_CITY');
  if (t.resource) {
    const kind = rules.records[t.resource]?.class;
    if (
      kind !== 'bonus' &&
      ((kind !== 'luxury' && kind !== 'strategic') ||
        resourceVisible(state, rules, t.resource, city.owner))
    )
      return refusal('ERR_DIST_RESOURCE');
  }
  if (t.feature !== null && t.feature !== 'feat.floodplains') {
    const ability = removableFeatureAbility[t.feature];
    const unlocked =
      ability &&
      state.tech.civs[city.owner]?.known.some((tech) => {
        const unlocks = rules.records[tech]?.unlocks;
        return Array.isArray(unlocks) && unlocks.includes(ability);
      });
    if (!unlocked) return refusal('ERR_DIST_FEATURE');
  }
  if (militaryOccupies(state, rules, city, tile)) return refusal('ERR_DIST_ENEMY_UNIT');
  return { ok: true as const, tile: t, distance, adjacent };
}

export function districtSite(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  { id, tile }: DistrictItem,
  districts: Readonly<Record<TileIndex, District>>,
): District {
  return {
    tile,
    city: city.id,
    type: id,
    builtAs: id,
    complete: false,
    progress: 0,
    cost: districtCost(state, ctx, city, id, Object.values(districts)).total,
    pillaged: false,
    hp: 0,
    strikeTurn: null,
    buildings: [],
  };
}

export function placeDistrictSite(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  city: City,
  item: DistrictItem,
) {
  const { tile, id } = item;
  if (state.districts.byTile[tile]) return;
  const district = districtSite(state, ctx, city, item, state.districts.byTile);
  const fields = clearTileForSite(state, ctx, tile, false);
  const scope = { tiles: [tile], civs: [city.owner], global: false };
  addRoad(state, ctx, tile, 'city');
  state.districts.byTile[tile] = district;
  clearPins(state, tile);
  ctx.emit({ type: 'TileChanged', tile, fields: [...fields, 'district'] }, scope);
  ctx.emit(
    { type: 'DistrictPlaced', city: city.id, district: id, tile, cost: district.cost },
    scope,
  );
}
