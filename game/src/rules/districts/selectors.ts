import { pctOf } from '#core/fixed.ts';
import { hexRange, tileIndex, tileOffset, toAxial, toOffset } from '#core/hex.ts';
import type { TileIndex } from '#core/types.ts';
import { baseItemType as baseDistrictType } from '#data/itemFamily.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { effectAppliers } from '#rules/effects/_generated/kinds.ts';
import { collectEffects } from '#rules/effects/collect.ts';
import type { RulesContext, Validation } from '#rules/engine/types.ts';
import { hasRiver, isCoastal, isWater, neighbours } from '#rules/map/selectors.ts';
import type {
  CityId,
  CivId,
  DistrictTypeId,
  GreatPersonClassId,
  WonderId,
} from '#rules/state/ids.ts';
import type { City } from '#rules/state/types.ts';
import { breakdown, breakdownPart, resourceVisible, tileYield } from '#rules/tiles/selectors.ts';
import type { YieldAmounts } from '#rules/tiles/events.ts';
import { isVisible, seenTile } from '#rules/visibility/selectors.ts';
import { districtPlacement, districtSiteTerrain, militaryOccupies } from './sites.ts';
import type { District } from './slice.ts';

interface AdjacencyRow {
  match: string;
  value: number;
  ownTile?: boolean;
  requiresWonder?: WonderId | null;
}

export interface AssumedSite {
  tile: TileIndex;
  kind: DistrictTypeId | WonderId;
}

export { districtAvailable, districtCapacity, districtCost } from './sites.ts';

export function districtPlanPlacements(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  id: DistrictTypeId,
) {
  return sitePlacements(state, ctx, city, (tile) =>
    districtSiteTerrain(state, ctx, city, { id, tile }, state.districts.byTile, {
      assumeOwned: true,
    }),
  );
}

export function districtPlacements(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  id: DistrictTypeId,
  opts?: { assumeOwned: boolean },
) {
  return sitePlacements(state, ctx, city, (tile) =>
    districtPlacement(
      state,
      ctx,
      city,
      { kind: 'district', id, tile },
      state.districts.byTile,
      opts,
    ),
  );
}

export function sitePlacements(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  validate: (tile: TileIndex) => Validation,
) {
  const { width, height } = state.map;
  const center = toAxial(tileOffset(city.tile, width));
  return hexRange(center, ctx.rules.constants.DIST?.DIST_PLACE_RADIUS ?? 3)
    .map((hex) => tileIndex(toOffset(hex), width, height))
    .filter((tile): tile is TileIndex => tile !== null)
    .sort((a, b) => a - b)
    .map((tile) => {
      const result = validate(tile);
      return result.ok
        ? { tile, valid: true as const }
        : { tile, valid: false as const, reason: result.reason };
    });
}

function districtAt(
  state: Readonly<GameState>,
  civ: CivId,
  tile: TileIndex,
  assumed: readonly AssumedSite[],
) {
  const district = state.districts.byTile[tile];
  if (district && state.cities[district.city]?.owner === civ) return district.type;
  const planned = assumed.find((item) => item.tile === tile)?.kind;
  return planned?.startsWith('dist.') ? (planned as DistrictTypeId) : undefined;
}

export function adjacencyDelta(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  kind: DistrictTypeId | WonderId,
  tile: TileIndex,
  assumed: readonly AssumedSite[] = [],
) {
  const placed = [...assumed.filter((item) => item.tile !== tile), { tile, kind }];
  return neighbours(state, tile).flatMap((neighbor) => {
    const district = districtAt(state, civ, neighbor, assumed);
    return district
      ? [
          {
            tile: neighbor,
            kind: district,
            before: adjacency(state, ctx, civ, district, neighbor, assumed).total,
            after: adjacency(state, ctx, civ, district, neighbor, placed).total,
          },
        ]
      : [];
  });
}

export function tileLoss(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  tile: TileIndex,
  assumed: readonly AssumedSite[] = [],
) {
  const ground = state.map.tiles[tile];
  if (!ground) return 0;
  const constants = ctx.rules.constants.DIST;
  const { food, production, gold } = tileYield(state, ctx, tile, civ);
  const resource = ground.resource && ctx.rules.records[ground.resource]?.class === 'bonus';
  const holyWoods =
    ground.feature === 'feat.woods' &&
    neighbours(state, tile).some(
      (neighbor) => districtAt(state, civ, neighbor, assumed) === 'dist.holy_site',
    );
  return (
    pctOf(
      food.total * (constants?.PLAN_W_FOOD ?? 3) +
        production.total * (constants?.PLAN_W_PROD ?? 2) +
        gold.total * (constants?.PLAN_W_GOLD ?? 1),
      constants?.PLAN_LOSS_SCALE_PCT ?? 50,
    ) +
    (resource || ground.improvement ? (constants?.PLAN_LOSS_RESOURCE ?? 60) : 0) +
    (holyWoods ? (constants?.PLAN_LOSS_HOLY_WOODS ?? 40) : 0)
  );
}

export function siteScore(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  type: DistrictTypeId,
  tile: TileIndex,
  assumed: readonly AssumedSite[],
  weightPct: number,
  known?: (tile: TileIndex) => boolean,
) {
  const constants = ctx.rules.constants.DIST;
  const plan = ctx.rules.records[type]?.plan as { synergyPairs?: readonly string[] } | undefined;
  const synergy = neighbours(state, tile).reduce((value, neighbor) => {
    const district = districtAt(state, civ, neighbor, assumed);
    const site = state.wonders.sites[neighbor];
    const pair = district
      ? plan?.synergyPairs?.includes(baseDistrictType(ctx.rules, district))
      : plan?.synergyPairs?.includes('wonder') &&
        ((site && state.cities[site.city]?.owner === civ) ||
          Object.values(state.wonders.built).some(
            (record) => record.tile === neighbor && state.cities[record.city]?.owner === civ,
          ) ||
          assumed.some((entry) => entry.tile === neighbor && entry.kind.startsWith('won.')));
    return (
      value +
      (district ? (constants?.PLAN_SYNERGY_DISTRICT ?? 10) : 0) +
      (pair ? (constants?.PLAN_SYNERGY_PAIR ?? 20) : 0)
    );
  }, 0);
  const value =
    pctOf(adjacency(state, ctx, civ, type, tile, assumed, known).total, weightPct) +
    synergy -
    tileLoss(state, ctx, civ, tile, assumed);
  return value > 0 &&
    state.map.tiles[tile]?.owner === null &&
    !state.world.camps[tile] &&
    neighbours(state, tile).some((neighbor) => {
      const city = state.map.tiles[neighbor]!.city;
      return city !== null && state.cities[city]?.owner === civ;
    })
    ? pctOf(value, constants?.PLAN_CLAIMABLE_PCT ?? 80)
    : value;
}

export { baseDistrictType };

export function buildValue(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  type: DistrictTypeId,
  tile: TileIndex,
  assumed: readonly AssumedSite[],
  weightPct: number,
  amenitySurplus: number,
  known?: (tile: TileIndex) => boolean,
) {
  const { owner } = city;
  const constants = ctx.rules.constants.DIST;
  const major = (id: CivId) => state.civs[id]?.kind === 'major';
  let need = 0;
  switch (baseDistrictType(ctx.rules, type)) {
    case 'dist.entertainment_complex':
      need = Math.max(0, -amenitySurplus) * (constants?.PLAN_NEED_EC_PER_AMENITY ?? 30);
      break;
    case 'dist.encampment':
      if (
        state.civs.some(
          ({ id }) =>
            id !== owner &&
            major(id) &&
            state.diplomacy.pairs[`${Math.min(id, owner)}:${Math.max(id, owner)}`]?.status ===
              'war',
        ) ||
        state.map.tiles.some(
          (ground, index) =>
            ground.city === city.id &&
            neighbours(state, index).some((n) => {
              if (known && !known(n)) return false;
              const other = state.map.tiles[n]!.owner;
              return (
                other !== null &&
                other !== owner &&
                (major(other) || state.civs[other]?.kind === 'freeCities')
              );
            }),
        )
      )
        need = constants?.PLAN_NEED_ENCAMPMENT ?? 40;
      break;
    case 'dist.harbor':
      if (
        isCoastal(state, city.tile) &&
        !Object.values(state.districts.byTile).some(
          ({ city: id, type: kind }) =>
            state.cities[id]?.owner === owner &&
            baseDistrictType(ctx.rules, kind) === 'dist.harbor',
        )
      )
        need = constants?.PLAN_NEED_HARBOR ?? 40;
      break;
  }
  return (
    pctOf(
      adjacency(state, ctx, owner, type, tile, assumed, known).total +
        (constants?.PLAN_BUILD_BONUS ?? 20),
      weightPct,
    ) + need
  );
}

export function districtActive(state: Readonly<GameState>, rules: Ruleset, district: District) {
  if (district.type === 'dist.city_center') return true;
  const city = state.cities[district.city];
  return (
    !!city &&
    district.complete &&
    !district.pillaged &&
    !militaryOccupies(state, rules, city, district.tile)
  );
}

export function activeDistricts(state: Readonly<GameState>, rules: Ruleset, city: CityId) {
  return Object.values(state.districts.byTile).filter(
    (district) => district.city === city && districtActive(state, rules, district),
  );
}

export function activeDistrictTypes(state: Readonly<GameState>, rules: Ruleset, city: CityId) {
  return activeDistricts(state, rules, city).flatMap(({ type }) => [
    type,
    baseDistrictType(rules, type),
  ]);
}

export function districtGreatPersonPoints(
  state: Readonly<GameState>,
  rules: Ruleset,
  city: CityId,
): Partial<Record<GreatPersonClassId, ReturnType<typeof breakdown>>> {
  const owner = state.cities[city]?.owner;
  if (owner === undefined) return {};
  const classes = new Map<GreatPersonClassId, ReturnType<typeof breakdownPart>[]>();
  for (const { type, buildings } of activeDistricts(state, rules, city)) {
    const row = rules.records[type];
    if (!row?.specialty || typeof row.gpClass !== 'string') continue;
    const gpClass = row.gpClass as GreatPersonClassId;
    const parts = classes.get(gpClass) ?? [];
    classes.set(gpClass, parts);
    parts.push(
      breakdownPart(type, rules.constants.DIST?.GPP_PER_DISTRICT ?? 10, 'base', {
        kind: 'district',
        id: type,
        civ: owner,
        city,
      }),
    );
    for (const { id, pillaged } of buildings) {
      const value = rules.records[id]?.gpp;
      if (!pillaged && typeof value === 'number' && value > 0)
        parts.push(breakdownPart(id, value, 'add', { kind: 'building', id, civ: owner, city }));
    }
  }
  return Object.fromEntries(
    [...classes].map(([gpClass, parts]) => [gpClass, breakdown('T10', parts)]),
  );
}

export function cityAdjacency(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: CityId,
) {
  const owner = state.cities[city]!.owner;
  return activeDistricts(state, ctx.rules, city).flatMap(({ tile, type }) => {
    const yieldKind = ctx.rules.records[type]?.adjacencyYield as
      keyof YieldAmounts | null | undefined;
    if (!yieldKind) return [];
    const { total } = adjacency(state, ctx, owner, type, tile);
    return total
      ? [
          {
            yieldKind,
            part: {
              ...breakdownPart(type, total, 'add', {
                kind: 'district',
                id: type,
                civ: owner,
                city,
              }),
              params: { tile },
            },
          },
        ]
      : [];
  });
}

export function adjacency(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  type: DistrictTypeId,
  tile: TileIndex,
  assumed: readonly AssumedSite[] = [],
  known?: (tile: TileIndex) => boolean,
) {
  const { rules } = ctx;
  const parts: ReturnType<typeof breakdownPart>[] = [];
  if (!state.map.tiles[tile]) return breakdown('T10', parts);
  const district = state.districts.byTile[tile];
  const city = state.cities[district?.city ?? state.map.tiles[tile]!.city ?? -1];
  const rows = (rules.records[type]?.adjacency ?? []) as readonly AdjacencyRow[];
  const built = Object.values(state.wonders.built);
  const owner = (cityId: number) => state.cities[cityId]?.owner;
  const allowed = (requiresWonder: AdjacencyRow['requiresWonder']) => {
    if (!requiresWonder) return true;
    const wonder = state.wonders.built[requiresWonder];
    return (
      (!!wonder && owner(wonder.city) === civ) ||
      assumed.some(({ kind }) => kind === requiresWonder)
    );
  };
  function add(row: AdjacencyRow, source: TileIndex) {
    parts.push({ ...breakdownPart(row.match, row.value, 'add'), params: { tile: source } });
  }
  for (const row of rows) {
    if (
      row.ownTile &&
      allowed(row.requiresWonder) &&
      (row.match === 'ownFlat' || (row.match === 'ownRiver' && hasRiver(state, tile)))
    )
      add(row, tile);
  }
  for (const source of neighbours(state, tile)) {
    if (known && !known(source)) continue;
    const terrain = state.map.tiles[source]!;
    const observed = !known || isVisible(ctx, civ, source) ? terrain : seenTile(state, civ, source);
    const district = state.districts.byTile[source];
    const plan = assumed.find((item) => item.tile === source)?.kind;
    const ownDistrict =
      district && owner(district.city) === civ
        ? district.type
        : plan?.startsWith('dist.')
          ? plan
          : undefined;
    const wonder = built.find((record) => record.tile === source);
    const resource = observed?.resource;
    const visibleResource = !!resource && resourceVisible(state, rules, resource, civ);
    const row = rows.find(({ match, ownTile, requiresWonder }) => {
      if (ownTile || !allowed(requiresWonder)) return false;
      const [kind, value] = match.split(':', 2);
      switch (kind) {
        case 'naturalWonder':
          return (
            !!terrain.naturalWonder &&
            (!value || value === 'any' || terrain.naturalWonder === value)
          );
        case 'relief':
          return terrain.relief === value;
        case 'feature':
          return observed?.feature === value;
        case 'district':
          return (
            !!ownDistrict &&
            (!value || ownDistrict === value || baseDistrictType(rules, ownDistrict) === value)
          );
        case 'wonder':
          return (wonder && owner(wonder.city) === civ) || plan?.startsWith('won.');
        case 'waterResource':
          return visibleResource && isWater(state, source);
        case 'strategicResource':
          return (
            visibleResource &&
            rules.records[resource!]?.class === 'strategic' &&
            !district &&
            !wonder &&
            !plan &&
            !state.wonders.sites[source]
          );
        case 'improvement':
          return observed?.improvement === value;
        default:
          return false;
      }
    });
    if (row) add(row, source);
  }
  const target =
    city?.owner === civ
      ? ({ kind: 'city', city: city.id } as const)
      : ({ kind: 'civ', civ } as const);
  const effects = collectEffects(state, ctx, target, {
    content: () => [],
    providers: [(s, c, t) => c.providedEffects?.(s, c, t) ?? []],
    testCondition: () => false,
  });
  const base = baseDistrictType(rules, type);
  for (const { effect, source } of effects) {
    const { district, amount } = effect.params;
    if (
      effect.kind !== 'adjacency.flat' ||
      typeof district !== 'string' ||
      typeof amount !== 'number'
    )
      continue;
    const value = effectAppliers['adjacency.flat']({ district, amount }, type, base);
    if (value !== null) parts.push(breakdownPart(source.id, value, 'add', source));
  }
  const total = breakdown('T10', parts).total;
  if (total < 0) parts.push(breakdownPart('clamp', -total, 'clamp'));
  return breakdown('T10', parts);
}
