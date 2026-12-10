import { decodeBitset, hasBit } from '#core/bitset.ts';
import { MinHeap } from '#core/heap.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { baseDistrictType } from '#rules/districts/selectors.ts';
import type { DerivedCache, RulesContext } from '#rules/engine/types.ts';
import { isPassable, isWater, neighbours } from '#rules/map/selectors.ts';
import type { CityId, CivId } from '#rules/state/ids.ts';

type Node = { id: number; cost: number };
type RouteCity = Pick<GameState['cities'][number], 'id' | 'owner' | 'tile'>;
export interface RouteKnowledge {
  cities: ReadonlyMap<CityId, RouteCity>;
  ownerAt: (tile: TileIndex) => CivId | null | undefined;
  harborAt: (tile: TileIndex) => boolean;
  passableAt: (tile: TileIndex) => boolean;
}
const compare = (a: Node, b: Node) => a.cost - b.cost || a.id - b.id;

function shortest(
  origin: number,
  edges: (id: number) => Iterable<Node>,
  limit = Infinity,
  destination?: number,
  comparePrevious = compare,
) {
  const costs = new Map([[origin, 0]]);
  const previous = new Map<number, number>();
  const heap = new MinHeap<Node>(compare);
  heap.push({ id: origin, cost: 0 });
  for (let node = heap.pop(); node; node = heap.pop()) {
    if (node.cost !== costs.get(node.id)) continue;
    if (node.id === destination) break;
    for (const { id, cost } of edges(node.id)) {
      const next = node.cost + cost;
      const best = costs.get(id) ?? Infinity;
      if (next > limit || next > best) continue;
      const prior = previous.get(id);
      if (
        next === best &&
        prior !== undefined &&
        comparePrevious(node, { id: prior, cost: costs.get(prior)! }) >= 0
      )
        continue;
      costs.set(id, next);
      previous.set(id, node.id);
      if (next < best) heap.push({ id, cost: next });
    }
  }
  return { costs, previous };
}

function chain(previous: ReadonlyMap<number, number>, destination: number) {
  const path: number[] = [];
  for (let id: number | undefined = destination; id !== undefined; id = previous.get(id))
    path.push(id);
  return path.reverse();
}

type LegCache = Map<CityId, ReturnType<typeof shortest>>;
const tradeLegs = new WeakMap<
  DerivedCache,
  {
    state: Readonly<GameState>;
    rules: Ruleset;
    rev: number;
    live: Map<CivId, LegCache>;
    observed: Map<CivId, { visible: ReadonlySet<TileIndex>; legs: LegCache }>;
  }
>();

export function cachedLegs(
  state: Readonly<GameState>,
  { cache, rules }: RulesContext<Ruleset>,
  civ: CivId,
  view: 'live' | 'observed',
) {
  let entry = tradeLegs.get(cache);
  if (!entry || entry.state !== state || entry.rules !== rules || entry.rev !== cache.rev) {
    entry = { state, rules, rev: cache.rev, live: new Map(), observed: new Map() };
    tradeLegs.set(cache, entry);
  }
  if (view === 'live') {
    let legs = entry.live.get(civ);
    if (!legs) entry.live.set(civ, (legs = new Map()));
    return legs;
  }
  const visible = cache.visible.get(civ);
  let observed = entry.observed.get(civ);
  if (
    !observed ||
    observed.visible.size !== (visible?.size ?? 0) ||
    (visible && [...visible].some((tile) => !observed!.visible.has(tile)))
  ) {
    observed = { visible: new Set(visible), legs: new Map() };
    entry.observed.set(civ, observed);
  }
  return observed.legs;
}

const pair = (state: Readonly<GameState>, a: CivId, b: CivId) =>
  state.diplomacy.pairs[`${Math.min(a, b)}:${Math.max(a, b)}`];

export function hostile(state: Readonly<GameState>, civ: CivId, other: CivId) {
  return (
    [civ, other].some((id) => {
      const kind = state.civs[id]?.kind;
      return kind === 'barbarian' || kind === 'freeCities';
    }) || pair(state, civ, other)?.status === 'war'
  );
}

function routeTerrain(
  state: Readonly<GameState>,
  rules: Ruleset,
  civ: CivId,
  knowledge?: RouteKnowledge,
) {
  const seat = state.civs[civ]!;
  const explored = decodeBitset(seat.explored, state.map.tiles.length);
  const unlocks = new Set(
    (state.tech.civs[civ]?.known ?? []).flatMap((tech) =>
      Array.isArray(rules.records[tech]?.unlocks) ? rules.records[tech].unlocks : [],
    ),
  );
  const constants = rules.constants.TRADE;
  const range = constants?.ROUTE_RANGE ?? 20;
  const land = constants?.ROUTE_LAND_STEP ?? 2;
  const sea = constants?.ROUTE_WATER_STEP ?? 1;
  const centers = new Set(
    (knowledge ? [...knowledge.cities.values()] : Object.values(state.cities)).map(
      ({ tile }) => tile,
    ),
  );
  const allowed = (tile: TileIndex) => {
    const row = state.map.tiles[tile];
    const owner = knowledge ? knowledge.ownerAt(tile) : row?.owner;
    return (
      row &&
      (knowledge ? knowledge.passableAt(tile) : isPassable(state, tile)) &&
      hasBit(explored, tile) &&
      owner !== undefined &&
      (owner === null || !hostile(state, civ, owner)) &&
      (!isWater(state, tile) ||
        (unlocks.has('abl.sea_trade') && (row.terrain !== 'ter.ocean' || unlocks.has('abl.ocean'))))
    );
  };
  const harbor = (tile: TileIndex) => {
    if (knowledge) return knowledge.harborAt(tile);
    const district = state.districts.byTile[tile];
    const city = district && state.cities[district.city];
    return (
      !!district?.complete &&
      !!city &&
      !hostile(state, civ, city.owner) &&
      baseDistrictType(rules, district.type) === 'dist.harbor'
    );
  };
  const tileEdges = (tile: TileIndex) => {
    const water = isWater(state, tile);
    return neighbours(state, tile).flatMap((id) => {
      if (!allowed(id)) return [];
      const nextWater = isWater(state, id);
      return water === nextWater || centers.has(water ? id : tile) || harbor(water ? tile : id)
        ? [{ id, cost: nextWater ? sea : land }]
        : [];
    });
  };
  return {
    allowed,
    tileEdges,
    range,
    stepCost: (tile: TileIndex) => (isWater(state, tile) ? sea : land),
  };
}

export function traderRange(
  state: Readonly<GameState>,
  rules: Ruleset,
  civ: CivId,
  origin: CityId,
) {
  const city = state.cities[origin];
  if (!city || city.owner !== civ) return new Set<TileIndex>();
  const { allowed, tileEdges, range } = routeTerrain(state, rules, civ);
  if (!allowed(city.tile)) return new Set<TileIndex>();
  const reachable = new Set<TileIndex>();
  const visited = new Set<TileIndex>();
  const origins = new Set([city.tile]);
  for (const start of origins) {
    visited.add(start);
    for (const tile of shortest(start, tileEdges, range).costs.keys()) {
      reachable.add(tile);
      const other = state.map.tiles[tile]?.city;
      if (
        other != null &&
        state.cities[other]?.tile === tile &&
        !visited.has(tile) &&
        state.trade.posts[other]?.includes(civ)
      )
        origins.add(tile);
    }
  }
  return reachable;
}

export function storedPathValid(
  state: Readonly<GameState>,
  rules: Ruleset,
  civ: CivId,
  origin: CityId,
  destination: CityId,
  path: readonly TileIndex[],
) {
  const from = state.cities[origin];
  const to = state.cities[destination];
  if (
    !from ||
    !to ||
    hostile(state, civ, to.owner) ||
    path[0] !== from.tile ||
    path.at(-1) !== to.tile
  )
    return false;
  const { allowed, tileEdges, range } = routeTerrain(state, rules, civ);
  if (!allowed(from.tile)) return false;
  const relays = new Set(
    Object.values(state.cities)
      .filter(
        ({ id }) => id !== destination && (id === origin || state.trade.posts[id]?.includes(civ)),
      )
      .map(({ tile }) => tile),
  );
  let leg = 0;
  for (let i = 1; i < path.length; i++) {
    const tile = path[i]!;
    const edge = tileEdges(path[i - 1]!).find(({ id }) => id === tile);
    if (!edge || (leg += edge.cost) > range) return false;
    if (relays.has(tile)) leg = 0;
  }
  return true;
}

export function routePath(
  state: Readonly<GameState>,
  rules: Ruleset,
  civ: CivId,
  origin: CityId,
  destination: CityId,
  knowledge?: RouteKnowledge,
  legs: LegCache = new Map(),
  additionalRelay?: CityId,
) {
  const seat = state.civs[civ];
  const cityAt = (id: CityId) => (knowledge ? knowledge.cities.get(id) : state.cities[id]);
  const from = cityAt(origin);
  const to = cityAt(destination);
  const noPath = { ok: false, reason: 'ERR_TRADE_NO_PATH' } as const;
  if (seat?.kind !== 'major' || !seat.alive || !from || !to) return noPath;
  const { allowed, tileEdges, range } = routeTerrain(state, rules, civ, knowledge);
  if (!allowed(from.tile) || !allowed(to.tile)) return noPath;

  const relays = (knowledge ? [...knowledge.cities.values()] : Object.values(state.cities)).filter(
    ({ id, tile }) =>
      id === destination ||
      (id !== origin &&
        (id === additionalRelay || state.trade.posts[id]?.includes(civ)) &&
        allowed(tile)),
  );
  const routes = shortest(
    origin,
    (city) => {
      let leg = legs.get(city);
      if (!leg) legs.set(city, (leg = shortest(cityAt(city)!.tile, tileEdges, range)));
      return relays.flatMap(({ id, tile }) => {
        const cost = leg.costs.get(tile);
        return id !== city && cost !== undefined ? [{ id, cost }] : [];
      });
    },
    Infinity,
    destination,
    (a, b) => a.id - b.id,
  );
  const cost = routes.costs.get(destination);
  if (cost === undefined) {
    const needed = shortest(
      from.tile,
      tileEdges,
      rules.constants.TRADE?.ROUTE_SEARCH_CAP ?? 60,
      to.tile,
    ).costs.get(to.tile);
    return needed === undefined
      ? noPath
      : ({ ok: false, reason: 'ERR_TRADE_OUT_OF_RANGE', params: { needed, range } } as const);
  }
  const cities = chain(routes.previous, destination);
  const path = [from.tile];
  for (let i = 1; i < cities.length; i++) {
    const end = cityAt(cities[i]!)!.tile;
    path.push(...chain(legs.get(cities[i - 1]!)!.previous, end).slice(1));
  }
  return { ok: true, path, cost, usesWater: path.some((tile) => isWater(state, tile)) } as const;
}

export function tradeDestination(
  state: Readonly<GameState>,
  rules: Ruleset,
  civ: CivId,
  origin: CityId,
  destination: CityId,
  currentDestination?: CityId,
  knowledge?: RouteKnowledge,
  legs?: LegCache,
) {
  if (origin === destination || currentDestination === destination)
    return { ok: false, reason: 'ERR_TRADE_SAME_CITY' } as const;
  const city = knowledge ? knowledge.cities.get(destination) : state.cities[destination];
  const owner = city && state.civs[city.owner];
  if (!city || !owner?.alive || (owner.kind !== 'major' && owner.kind !== 'cityState'))
    return { ok: false, reason: 'ERR_TRADE_INVALID_OWNER' } as const;
  if (civ !== owner.id && pair(state, civ, owner.id)?.met == null)
    return { ok: false, reason: 'ERR_TRADE_NOT_MET' } as const;
  const seat = state.civs[civ];
  if (!seat || !hasBit(decodeBitset(seat.explored, state.map.tiles.length), city.tile))
    return { ok: false, reason: 'ERR_TRADE_NOT_DISCOVERED' } as const;
  if (hostile(state, civ, owner.id)) return { ok: false, reason: 'ERR_TRADE_AT_WAR' } as const;
  if (
    Object.values(state.trade.routes).some(
      (route) =>
        route.owner === civ && route.origin === origin && route.destination === destination,
    )
  )
    return { ok: false, reason: 'ERR_TRADE_DUPLICATE' } as const;
  return routePath(state, rules, civ, origin, destination, knowledge, legs);
}

export function routeLegs(
  state: Readonly<GameState>,
  rules: Ruleset,
  civ: CivId,
  path: readonly TileIndex[],
  knowledge: RouteKnowledge,
) {
  const { range, allowed, stepCost } = routeTerrain(state, rules, civ, knowledge);
  const end = path.at(-1);
  const posts = new Map(
    [...knowledge.cities.values()]
      .filter(({ id, tile }) => state.trade.posts[id]?.includes(civ) && allowed(tile))
      .map(({ id, tile }) => [tile, id]),
  );
  const legs: { cost: number; relay: { city: CityId; tile: TileIndex } | null }[] = [];
  let cost = 0;
  for (const [index, tile] of path.entries()) {
    if (index === 0) continue;
    cost += stepCost(tile);
    if (index === path.length - 1) {
      legs.push({ cost, relay: null });
    } else {
      const city = tile === end ? undefined : posts.get(tile);
      if (city === undefined) continue;
      legs.push({ cost, relay: { city, tile } });
      cost = 0;
    }
  }
  return { legs, range };
}
