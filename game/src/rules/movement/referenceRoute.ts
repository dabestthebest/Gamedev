import { createBitset, decodeBitset, hasBit } from '#core/bitset.ts';
import { MinHeap } from '#core/heap.ts';
import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { isWater, neighbours } from '#rules/map/selectors.ts';
import type { UnitTypeId } from '#rules/state/ids.ts';
import type { Unit } from '#rules/state/types.ts';
import { isVisible } from '#rules/visibility/selectors.ts';
import { barbarianBorderProtected } from './barbarian.ts';
import { canEmbark, canEnterOcean, maxMovement, ownCoastalCenter } from './naval.ts';
import { canEnterTerritory, stepCost } from './selectors.ts';
import { unitSlot } from './stack.ts';
import { atWar, zocEffect } from './zoc.ts';

type Leg = { tile: number; turn: number };
type Node = Leg & { left: number; embarked: boolean; path: Leg[] };

export function referenceUnitRoute(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: number,
  type: UnitTypeId,
  origin: number,
  destinations: readonly number[],
  options: {
    maxTurns: number;
    warTarget?: number;
    landOnly?: boolean;
    unitId?: number;
    canEndTurnAt?: (tile: number) => boolean;
    canEnter?: (tile: number) => boolean;
    requireMovesAtDestination?: boolean;
  },
) {
  const rules = ctx.rules;
  const definition = rules.records[type];
  const own = state.civs[civ];
  const goals = new Set(destinations);
  const ship = definition?.domain === 'naval';
  const religious = definition?.class === 'uclass.religious';
  const maxMoves = definition?.moves;
  if (
    !own ||
    !state.map.tiles[origin] ||
    !goals.size ||
    typeof maxMoves !== 'number' ||
    maxMoves <= 0
  )
    return null;
  const visible = (tile: number) => isVisible(ctx, civ, tile);
  const known = (tile: number) => visible(tile) || !!own.seen[tile];
  const explored = own.explored
    ? decodeBitset(own.explored, state.map.tiles.length)
    : createBitset(state.map.tiles.length);
  const tiles = state.map.tiles.map((tile, at) => {
    if (visible(at)) return tile;
    const seen = own.seen[at];
    if (seen || hasBit(explored, at))
      return {
        ...tile,
        owner: seen?.owner ?? null,
        city: seen?.city ?? null,
        feature: seen?.feature ?? null,
        improvement: seen?.improvement ?? null,
        resource: seen?.resource ?? null,
        road: seen?.road ?? false,
      };
    return {
      ...tile,
      terrain: ship ? ('ter.coast' as const) : ('ter.grassland' as const),
      relief: 'flat' as const,
      feature: null,
      improvement: null,
      resource: null,
      owner: null,
      city: null,
      road: false,
      rivers: 0,
      naturalWonder: null,
    };
  });
  const visibleUnits = Object.values(state.units).filter(
    ({ id, owner, tile }) => id !== options.unitId && (owner === civ || visible(tile)),
  );
  const units = Object.fromEntries(visibleUnits.map((unit) => [unit.id, unit]));
  const cities = Object.fromEntries(
    Object.values(state.cities)
      .filter(({ owner, tile }) => owner === civ || visible(tile))
      .map((city) => [city.id, city]),
  );
  const byTile = Object.fromEntries(
    Object.entries(state.districts.byTile).filter(
      ([tile, site]) => cities[site.city]?.owner === civ || visible(Number(tile)),
    ),
  );
  const world = {
    ...state,
    map: { ...state.map, tiles },
    units,
    cities,
    districts: { ...state.districts, byTile },
  };
  const matching = unitSlot(rules, type);
  const actual = options.unitId === undefined ? undefined : state.units[options.unitId];
  if (
    options.unitId !== undefined &&
    (!actual || actual.owner !== civ || actual.type !== type || actual.tile !== origin)
  )
    return null;
  const reference: Unit = actual
    ? { ...actual }
    : {
        id: -1,
        owner: civ,
        type,
        tile: origin,
        hp: 100,
        moves: maxMoves,
        maxMoves,
        xp: 0,
        xpBonusPct: 0,
        movesBonus: 0,
        promotions: [],
        embarked: !ship && isWater(world, origin),
        charges: 0,
        order: null,
        homeCity: null,
        createdTurn: state.meta.turn,
        movedTurn: null,
        attackedTurn: null,
        pillagedTurn: null,
        attacksThisTurn: 0,
        movementLocked: false,
        fortifyTurns: 0,
      };
  units[reference.id] = reference;
  const occupants = new Map<number, Unit[]>();
  for (const unit of visibleUnits) {
    const list = occupants.get(unit.tile) ?? [];
    list.push(unit);
    occupants.set(unit.tile, list);
  }
  const stacked = (tile: number) =>
    occupants
      .get(tile)
      ?.some((unit) => unit.owner === civ && unitSlot(rules, unit.type) === matching);
  const initial = {
    tile: origin,
    turn: 1,
    left: actual ? (actual.movementLocked ? 0 : actual.moves) : maxMovement(world, ctx, reference),
    embarked: reference.embarked,
    path: [],
  };
  const axial = (tile: number) => toAxial(tileOffset(tile, world.map.width));
  const ends = [...goals].map(axial);
  const minStep = tiles.some(({ road }) => road) && !ship ? 1 : 4;
  const heuristic = (tile: number) =>
    Math.min(...ends.map((end) => hexDistance(axial(tile), end))) * minStep;
  const pathCost = (node: Node) => node.turn * 1000 - node.left;
  const order = (a: Node, b: Node) =>
    pathCost(a) + heuristic(a.tile) - pathCost(b) - heuristic(b.tile) ||
    heuristic(a.tile) - heuristic(b.tile) ||
    a.tile - b.tile ||
    Number(a.embarked) - Number(b.embarked);
  const open = new MinHeap<Node>(order);
  const key = ({ tile, embarked }: Node) => 2 * tile + Number(embarked);
  const best = new Map<number, Node>([[key(initial), initial]]);
  open.push(initial);
  while (open.size) {
    const current = open.pop()!;
    if (best.get(key(current)) !== current) continue;
    if (
      goals.has(current.tile) &&
      (current.tile === origin || !stacked(current.tile)) &&
      (options.canEndTurnAt?.(current.tile) ?? true)
    ) {
      if (!options.requireMovesAtDestination)
        return { turns: current.path.length ? current.turn : 0, path: current.path };
      const turns = current.turn + Number(current.left <= 0);
      return turns <= options.maxTurns ? { turns, path: current.path } : null;
    }
    const { tile: from } = current;
    Object.assign(reference, { tile: from, embarked: current.embarked });
    const full = maxMovement(world, ctx, reference);
    for (const to of neighbours(world, from)) {
      if (options.canEnter?.(to) === false) continue;
      const tile = tiles[to]!;
      const seen = !visible(to) ? own.seen[to] : undefined;
      const water = isWater(world, to);
      const port = ownCoastalCenter(world, civ, to);
      if (
        (ship && !water && !port) ||
        (water && options.landOnly) ||
        (!ship && water && !current.embarked && !canEmbark(world, reference)) ||
        (tile.terrain === 'ter.ocean' && !canEnterOcean(world, reference, ship)) ||
        barbarianBorderProtected(world, rules, reference, tile.owner) ||
        (tile.owner !== options.warTarget &&
          !canEnterTerritory(world, civ, tile.owner, religious)) ||
        (own.kind === 'major' &&
          state.world.villageOffers[civ] &&
          (seen?.village || (visible(to) && state.world.villages.includes(to)))) ||
        (matching !== 'military' && (seen?.camp || (visible(to) && !!state.world.camps[to])))
      )
        continue;
      if (
        (tile.city !== null &&
          cities[tile.city]?.tile === to &&
          cities[tile.city]?.owner !== civ) ||
        (seen?.cityPopulation != null && seen.owner !== civ) ||
        (byTile[to]?.type === 'dist.encampment' && cities[byTile[to].city]?.owner !== civ) ||
        (seen?.district === 'dist.encampment' && seen.owner !== civ)
      )
        continue;
      if (
        occupants
          .get(to)
          ?.some(
            (unit) =>
              unit.owner !== civ &&
              unitSlot(rules, unit.type) !== 'trader' &&
              !(
                matching === 'military' &&
                unitSlot(rules, unit.type) === 'civilian' &&
                atWar(world, civ, unit.owner)
              ),
          )
      )
        continue;
      let turn = current.turn;
      let left = current.left;
      const costAt = (moves: number) =>
        !known(to) && !hasBit(explored, to) && water === isWater(world, from)
          ? 4
          : stepCost(world, ctx, reference.id, from, to, moves)?.total;
      let cost = costAt(left);
      if (cost === undefined) continue;
      if (left <= 0 || (cost > left && left !== full)) {
        if (stacked(from) && from !== origin) continue;
        if ((from !== origin || current.path.length) && options.canEndTurnAt?.(from) === false)
          continue;
        turn++;
        left = full;
        cost = costAt(left)!;
      }
      if (turn > options.maxTurns) continue;
      const embarked = !ship && water;
      left = zocEffect(world, rules, reference, to) ? 0 : Math.max(0, left - cost);
      if (embarked !== current.embarked)
        left = Math.min(left, maxMovement(world, ctx, { ...reference, tile: to, embarked }));
      if (!left && (stacked(to) || options.canEndTurnAt?.(to) === false)) continue;
      const next = { tile: to, turn, left, embarked, path: [...current.path, { tile: to, turn }] };
      const previous = best.get(key(next));
      if (!previous || pathCost(next) < pathCost(previous)) {
        best.set(key(next), next);
        open.push(next);
      }
    }
  }
  return null;
}
