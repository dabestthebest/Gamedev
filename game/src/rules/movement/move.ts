import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import { transferCity } from '#rules/engine/cities.ts';
import type { CommandHandler, RulesContext } from '#rules/engine/types.ts';
import { removeUnit, transferUnit } from '#rules/engine/units.ts';
import { isWater, neighbours } from '#rules/map/selectors.ts';
import type { City, Unit } from '#rules/state/types.ts';
import { refreshCiv } from '#rules/visibility/memory.ts';
import { isVisible } from '#rules/visibility/selectors.ts';
import { reportBarbarianApproach } from './approach.ts';
import { barbarianBorderProtected, canSackCity, isCampGuard } from './barbarian.ts';
import { canEmbark, canEnterOcean, maxMovement, ownCoastalCenter } from './naval.ts';
import { canEnterTerritory, stepCost } from './selectors.ts';
import { atWar, zocEffect } from './zoc.ts';

function slot(rules: Ruleset, unit: Unit) {
  if (unit.type === 'unit.trader') return 'trader';
  const def = rules.records[unit.type];
  const unitClass = def?.class;
  if (def?.domain === 'naval') return 'ship';
  return typeof unitClass === 'string' && rules.records[unitClass]?.military === true
    ? 'military'
    : 'civilian';
}

function canCapture(state: Readonly<GameState>, rules: Ruleset, unit: Unit, other: Unit) {
  const layer = slot(rules, unit);
  return (
    (layer === 'military' || layer === 'ship') &&
    slot(rules, other) === 'civilian' &&
    atWar(state, unit.owner, other.owner)
  );
}

export function canAdvanceInto(
  state: Readonly<GameState>,
  rules: Ruleset,
  unit: Unit,
  tile: TileIndex,
) {
  const layer = slot(rules, unit);
  const entry = state.map.tiles[tile];
  const city = entry?.city == null ? undefined : state.cities[entry.city];
  if (
    state.civs[unit.owner]?.kind === 'cityState' &&
    (state.world.camps[tile] ||
      entry?.improvement === 'imp.barbarian_camp' ||
      (city?.tile === tile && city.owner !== unit.owner) ||
      (layer !== 'ship' && isWater(state, tile) && !isWater(state, unit.tile)) ||
      !cityStateLeash(state, rules, unit.owner, unit.tile, tile))
  )
    return false;
  if (villageBlocked(state, unit, tile)) return false;
  return !Object.values(state.units).some((other) => {
    if (other.id === unit.id || other.tile !== tile) return false;
    const otherLayer = slot(rules, other);
    if (otherLayer === 'trader') return false;
    return other.owner === unit.owner
      ? layer === otherLayer
      : !canCapture(state, rules, unit, other);
  });
}

export function canOccupyEncampment(
  state: Readonly<GameState>,
  rules: Ruleset,
  unit: Unit,
  tile: TileIndex,
) {
  const district = state.districts.byTile[tile];
  if (district?.type !== 'dist.encampment' || !district.complete || district.hp !== 0) return false;
  const owner = state.cities[district.city]?.owner;
  const cls = rules.records[unit.type]?.class;
  return (
    owner !== undefined &&
    atWar(state, unit.owner, owner) &&
    slot(rules, unit) === 'military' &&
    cls !== 'uclass.ranged' &&
    cls !== 'uclass.siege' &&
    !Object.values(state.units).some(
      (other) =>
        other.tile === tile &&
        other.owner !== unit.owner &&
        slot(rules, other) !== 'trader' &&
        !canCapture(state, rules, unit, other),
    )
  );
}

function reportDistrictCapture(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  unit: Unit,
  tile: TileIndex,
) {
  if (state.districts.byTile[tile]?.pillaged || !canOccupyEncampment(state, ctx.rules, unit, tile))
    return;
  const owner = state.cities[state.districts.byTile[tile]!.city]!.owner;
  ctx.emit(
    { type: 'DistrictCaptured', tile, by: unit.owner },
    { tiles: [tile], civs: [owner, unit.owner], global: false },
  );
}

function villageBlocked(state: Readonly<GameState>, unit: Unit, tile: TileIndex) {
  return (
    state.civs[unit.owner]?.kind === 'major' &&
    state.world.villages.includes(tile) &&
    Boolean(state.world.villageOffers[unit.owner])
  );
}

function cityStateLeash(
  state: Readonly<GameState>,
  rules: Ruleset,
  owner: Unit['owner'],
  from: TileIndex,
  to: TileIndex,
) {
  const { width } = state.map;
  const source = toAxial(tileOffset(from, width));
  const target = toAxial(tileOffset(to, width));
  let fromTerritory = Infinity;
  let toTerritory = Infinity;
  for (const [tile, entry] of state.map.tiles.entries()) {
    if (entry.owner !== owner) continue;
    const hex = toAxial(tileOffset(tile, width));
    fromTerritory = Math.min(fromTerritory, hexDistance(source, hex));
    toTerritory = Math.min(toTerritory, hexDistance(target, hex));
  }
  return toTerritory <= Math.max(rules.constants.CS!.CS_LEASH!, fromTerritory);
}

function step(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  unit: Unit,
  from: TileIndex,
  to: TileIndex,
  moves: number,
  ignore?: number,
  maxMoves = unit.maxMoves,
  moveStart = unit.tile,
) {
  const fail = (reason: string) => ({ ok: false as const, reason, params: {} });
  if (unit.movementLocked || isCampGuard(state, unit)) return fail('ERR_MOVEMENT_LOCKED');
  if (!neighbours(state, from).includes(to)) return fail('ERR_MOVEMENT_INVALID_PATH');
  const layer = slot(ctx.rules, unit);
  if (layer === 'trader') return fail('ERR_UNITS_TRADER_NO_MOVE');
  const village = state.civs[unit.owner]?.kind === 'major' && state.world.villages.includes(to);
  if (villageBlocked(state, unit, to)) return fail('ERR_WORLD_VILLAGE_PENDING');
  if (moves <= 0) return fail('ERR_MOVEMENT_NOT_ENOUGH_MOVES');
  const ship = layer === 'ship';
  const water = isWater(state, to);
  const { owner, city } = state.map.tiles[to]!;
  const center = city === null ? undefined : state.cities[city];
  const enemyCenter = center?.tile === to && center.owner !== unit.owner ? center : undefined;
  const sack =
    center?.tile === to && center.hp === 0 && canSackCity(state, ctx.rules, unit, center)
      ? center.id
      : null;
  let capture: number | null = null;
  if (enemyCenter?.hp === 0 && atWar(state, unit.owner, enemyCenter.owner) && sack === null) {
    const kind = state.civs[unit.owner]?.kind;
    if (kind !== 'barbarian') {
      if (kind === 'cityState') return fail('ERR_CS_UNIT_FORBIDDEN');
      const cls = ctx.rules.records[unit.type]?.class;
      if (
        (layer !== 'military' && layer !== 'ship') ||
        cls === 'uclass.ranged' ||
        cls === 'uclass.siege' ||
        cls === 'uclass.naval_ranged'
      )
        return fail('ERR_MOVEMENT_CANNOT_CAPTURE');
      capture = enemyCenter.id;
    }
  }
  const embarking = !ship && water && !isWater(state, from);
  if (embarking && state.civs[unit.owner]?.kind === 'cityState')
    return fail('ERR_CS_UNIT_FORBIDDEN');
  const cost = stepCost(state, ctx, unit.id, from, to, moves);
  if (
    !cost ||
    (embarking && !canEmbark(state, unit)) ||
    (ship &&
      !water &&
      sack === null &&
      capture === null &&
      !ownCoastalCenter(state, unit.owner, to))
  )
    return fail('ERR_MOVEMENT_IMPASSABLE');
  if (state.map.tiles[to]!.terrain === 'ter.ocean' && !canEnterOcean(state, unit, ship))
    return fail('ERR_MOVEMENT_OCEAN');
  if (barbarianBorderProtected(state, ctx.rules, unit, owner)) return fail('ERR_MOVEMENT_BORDERS');
  const district = state.districts.byTile[to];
  const districtOwner = district && state.cities[district.city]?.owner;
  const foreignEncampment = district?.type === 'dist.encampment' && districtOwner !== unit.owner;
  if (foreignEncampment && !canOccupyEncampment(state, ctx.rules, unit, to))
    return fail('ERR_MOVEMENT_OCCUPIED');
  if (owner !== null && owner !== unit.owner) {
    if (enemyCenter && sack === null && capture === null) return fail('ERR_MOVEMENT_OCCUPIED');
    if (
      !canEnterTerritory(state, unit.owner, owner) &&
      !(foreignEncampment && districtOwner === owner)
    )
      return fail('ERR_MOVEMENT_BORDERS');
  }
  const camp = state.world.camps[to];
  if (
    state.civs[unit.owner]?.kind === 'cityState' &&
    (camp || state.map.tiles[to]!.improvement === 'imp.barbarian_camp')
  )
    return fail('ERR_CS_UNIT_FORBIDDEN');
  if (camp) {
    if (layer !== 'military') return fail('ERR_WORLD_CAMP_CIVILIAN');
    if (state.civs[unit.owner]?.kind === 'barbarian' && camp.guard !== null)
      return fail('ERR_MOVEMENT_OCCUPIED');
  }
  if (
    state.civs[unit.owner]?.kind === 'cityState' &&
    !cityStateLeash(state, ctx.rules, unit.owner, moveStart, to)
  )
    return fail('ERR_CS_UNIT_LEASH');
  if (cost.total > moves && moves !== maxMoves) return fail('ERR_MOVEMENT_NOT_ENOUGH_MOVES');
  if (sack !== null)
    return { ok: true as const, left: 0, maxMoves, lock: false, stacked: false, sack, capture };
  let stacked = false;
  let friendly = 0;
  for (const other of Object.values(state.units)) {
    if (other.tile !== to || other.id === unit.id || other.id === ignore) continue;
    const otherLayer = slot(ctx.rules, other);
    if (otherLayer === 'trader') continue;
    if (other.owner !== unit.owner) {
      const defeatedGarrison =
        capture !== null &&
        (otherLayer === 'military' || otherLayer === 'ship') &&
        atWar(state, unit.owner, other.owner);
      if (!defeatedGarrison && !canCapture(state, ctx.rules, unit, other))
        return fail('ERR_MOVEMENT_OCCUPIED');
    } else {
      friendly++;
      if (layer === otherLayer) stacked = true;
    }
  }
  if (water && friendly >= 2) stacked = true;
  if (capture !== null && stacked) return fail('ERR_MOVEMENT_STACKING');
  if (village && stacked) return fail('ERR_MOVEMENT_OCCUPIED');
  const embarked = !ship && water;
  const changing = !ship && isWater(state, from) !== water;
  const nextMax = changing ? maxMovement(state, ctx, { ...unit, tile: to, embarked }) : maxMoves;
  const zoc = zocEffect(state, ctx.rules, unit, to);
  return {
    ok: true as const,
    left: zoc === 'stop' ? 0 : Math.min(nextMax, Math.max(0, moves - cost.total)),
    maxMoves: nextMax,
    lock: zoc === 'lock',
    stacked,
    sack: null,
    capture,
  };
}

export function cityCaptureStep(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  unit: Unit,
  tile: TileIndex,
) {
  const city = state.map.tiles[tile]?.city;
  const target = city == null ? undefined : state.cities[city];
  if (target?.tile !== tile || target.hp !== 0 || !atWar(state, unit.owner, target.owner))
    return null;
  if (state.civs[unit.owner]?.kind === 'barbarian') return null;
  const result = step(state, ctx, unit, unit.tile, tile, unit.moves);
  if (!result.ok) return result;
  return result.capture !== null && !result.stacked
    ? { ok: true as const, city: target.id, left: result.left }
    : { ok: false as const, reason: 'ERR_MOVEMENT_STACKING', params: {} };
}

export function sackStep(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  unit: Unit,
  tile: TileIndex,
) {
  const result = step(state, ctx, unit, unit.tile, tile, unit.moves);
  return result.ok && result.sack !== null ? result.sack : null;
}

function firstStep(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  unit: Unit,
  path: readonly TileIndex[],
  moveStart = unit.tile,
) {
  let from = unit.tile;
  let moves = unit.moves;
  let maxMoves = unit.maxMoves;
  let first: ReturnType<typeof step> | undefined;
  for (const to of path) {
    const result = step(state, ctx, unit, from, to, moves, undefined, maxMoves, moveStart);
    first ??= result;
    if (!result.ok) break;
    if (!result.stacked) return first;
    if (result.lock) break;
    from = to;
    moves = result.left;
    maxMoves = result.maxMoves;
  }
  if (first && !first.ok) return first;
  return {
    ok: false as const,
    reason: first ? 'ERR_MOVEMENT_STACKING' : 'ERR_MOVEMENT_INVALID_PATH',
    params: {},
  };
}

export function reachable(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, id: number) {
  return new Map([...reachablePaths(state, ctx, id)].map(([tile, { left }]) => [tile, left]));
}

export function reachablePaths(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  id: number,
  canEnter: (tile: TileIndex) => boolean = () => true,
) {
  const unit = state.units[id];
  const ends = new Map<TileIndex, { left: number; path: TileIndex[] }>();
  if (!unit) return ends;
  const best = new Map<TileIndex, { left: number; maxMoves: number; path: TileIndex[] }>([
    [unit.tile, { left: unit.moves, maxMoves: unit.maxMoves, path: [] }],
  ]);
  const todo = [unit.tile];
  for (const from of todo) {
    const current = best.get(from)!;
    for (const to of neighbours(state, from)) {
      if (!canEnter(to)) continue;
      const result = step(state, ctx, unit, from, to, current.left, undefined, current.maxMoves);
      if (!result.ok || result.left <= (best.get(to)?.left ?? -1)) continue;
      const next = { left: result.left, maxMoves: result.maxMoves, path: [...current.path, to] };
      best.set(to, next);
      if (!result.stacked) ends.set(to, { left: next.left, path: next.path });
      if (
        result.left > 0 &&
        !result.lock &&
        result.capture === null &&
        !(state.civs[unit.owner]?.kind === 'major' && state.world.villages.includes(to))
      )
        todo.push(to);
    }
  }
  return ends;
}

function enter(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  unit: Unit,
  tile: TileIndex,
  left: number,
) {
  const from = unit.tile;
  unit.tile = tile;
  const embarked = slot(ctx.rules, unit) !== 'ship' && isWater(state, tile);
  if (unit.embarked !== embarked) {
    unit.embarked = embarked;
    unit.maxMoves = maxMovement(state, ctx, unit);
  }
  unit.moves = Math.min(unit.maxMoves, left);
  unit.movedTurn = state.meta.turn;
  unit.fortifyTurns = 0;
  const zoc = zocEffect(state, ctx.rules, unit, tile);
  if (zoc === 'lock') unit.movementLocked = true;
  if (zoc === 'stop') unit.moves = 0;
  for (const other of Object.values(state.units)) {
    if (other.tile !== tile || !canCapture(state, ctx.rules, unit, other)) continue;
    if (
      state.civs[unit.owner]?.kind === 'barbarian' ||
      (other.type !== 'unit.settler' && other.type !== 'unit.builder')
    ) {
      removeUnit(state, ctx, other, 'killed', unit.owner);
    } else {
      transferUnit(state, ctx, other, unit.owner, 'capture');
      other.moves = 0;
      other.order = null;
    }
  }
  reportBarbarianApproach(state, ctx, unit.id, unit.owner, tile, from);
}

export function moveUnitTo(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  unit: Unit,
  tile: TileIndex,
  cost: number,
  cause: 'order' | 'advance',
) {
  const from = unit.tile;
  enter(state, ctx, unit, tile, Math.max(0, unit.moves - cost));
  refreshCiv(state, ctx, unit.owner, unit.id);
  ctx.emit(
    {
      type: 'UnitMoved',
      unit: unit.id,
      owner: unit.owner,
      path: [tile],
      embarked: unit.embarked,
      cause,
    },
    { tiles: [from, tile], civs: [unit.owner], global: false },
  );
  reportDistrictCapture(state, ctx, unit, tile);
}

export function captureCity(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  unit: Unit,
  city: City,
  cost: number,
  cause: 'order' | 'advance',
) {
  for (const other of Object.values(state.units)) {
    if (other.tile !== city.tile || other.owner === unit.owner) continue;
    const layer = slot(ctx.rules, other);
    if (layer === 'military' || layer === 'ship')
      removeUnit(state, ctx, other, 'cityLost', unit.owner);
  }
  moveUnitTo(state, ctx, unit, city.tile, cost, cause);
  const constants = ctx.rules.constants.UNIT;
  transferCity(state, ctx, city, unit.owner, city.founder === unit.owner ? 'returned' : 'captured');
  if (cause === 'order') {
    const gained = Math.floor(((constants?.XP_CITY_ZERO ?? 10) * (100 + unit.xpBonusPct)) / 100);
    unit.xp = Math.min(constants?.XP_MAX ?? 100, unit.xp + gained);
  }
}

export const moveUnit: CommandHandler<CommandOf<'MoveUnit'>, Ruleset> = {
  validate(state, { unit: id, path }, ctx) {
    return firstStep(state, ctx, state.units[id]!, path);
  },
  apply(state, { unit: id, path }, ctx) {
    const unit = state.units[id]!;
    const moveStart = unit.tile;
    const fromOrder = unit.order?.kind ?? 'none';
    const walked: TileIndex[] = [];
    const tiles = [unit.tile];
    let sack: number | null = null;
    let capture: { city: number; left: number } | undefined;
    for (let i = 0; i < path.length; i++) {
      const result = firstStep(state, ctx, unit, path.slice(i), moveStart);
      if (!result.ok) break;
      if (result.sack !== null) {
        sack = result.sack;
        break;
      }
      if (result.capture !== null) {
        capture = { city: result.capture, left: result.left };
        break;
      }
      const hidden = Object.values(state.units).filter(
        (u) =>
          u.owner !== unit.owner &&
          ['military', 'ship'].includes(slot(ctx.rules, u)) &&
          !isVisible(ctx, unit.owner, u.tile),
      );
      const to = path[i]!;
      enter(state, ctx, unit, to, result.left);
      walked.push(to);
      tiles.push(to);
      refreshCiv(state, ctx, unit.owner, id);
      if (
        !result.stacked &&
        (unit.movementLocked ||
          (state.civs[unit.owner]?.kind === 'major' && state.world.villages.includes(to)) ||
          hidden.some((u) => isVisible(ctx, unit.owner, u.tile)))
      )
        break;
    }
    const pending = sack === null && !capture ? path.slice(walked.length) : [];
    if (fromOrder !== 'automate' && fromOrder !== 'explore')
      unit.order = pending.length ? { kind: 'goto', target: pending.at(-1)!, path: pending } : null;
    const scope = { tiles, civs: [unit.owner], global: false };
    if (walked.length > 0 || (sack === null && !capture))
      ctx.emit(
        {
          type: 'UnitMoved',
          unit: id,
          owner: unit.owner,
          path: walked,
          embarked: unit.embarked,
          cause: 'order',
        },
        scope,
      );
    for (const tile of new Set(walked)) reportDistrictCapture(state, ctx, unit, tile);
    if (capture)
      captureCity(
        state,
        ctx,
        unit,
        state.cities[capture.city]!,
        unit.moves - capture.left,
        'order',
      );
    const order = unit.order?.kind ?? 'none';
    if (fromOrder !== order)
      ctx.emit({ type: 'UnitOrderChanged', unit: id, from: fromOrder, order }, scope);
    if (sack !== null) {
      const target = state.cities[sack]!;
      ctx.emit(
        { type: 'SackTriggered', city: sack, unit: id },
        { tiles: [unit.tile, target.tile], civs: [unit.owner, target.owner], global: false },
      );
    }
  },
  legal(state, civ, ctx) {
    return Object.values(state.units)
      .filter((u) => u.owner === civ)
      .flatMap((u) =>
        neighbours(state, u.tile)
          .filter((tile) => {
            const result = step(state, ctx, u, u.tile, tile, u.moves);
            return result.ok && !result.stacked;
          })
          .map((tile): CommandOf<'MoveUnit'> => ({
            type: 'MoveUnit',
            unit: u.id,
            civ,
            path: [tile],
          })),
      );
  },
};

export const swapUnits: CommandHandler<CommandOf<'SwapUnits'>, Ruleset> = {
  validate(state, { unit, other }, ctx) {
    const a = state.units[unit]!;
    const b = state.units[other]!;
    if (slot(ctx.rules, a) === 'trader' || slot(ctx.rules, b) === 'trader')
      return { ok: false, reason: 'ERR_UNITS_TRADER_NO_MOVE', params: {} };
    const ab = step(state, ctx, a, a.tile, b.tile, a.moves, b.id);
    const ba = step(state, ctx, b, b.tile, a.tile, b.moves, a.id);
    if (!ab.ok && ab.reason === 'ERR_WORLD_VILLAGE_PENDING') return ab;
    if (!ba.ok && ba.reason === 'ERR_WORLD_VILLAGE_PENDING') return ba;
    const villages = state.world.villages;
    return a.owner === b.owner &&
      !(
        state.civs[a.owner]?.kind === 'major' &&
        villages.includes(a.tile) &&
        villages.includes(b.tile)
      ) &&
      slot(ctx.rules, a) === slot(ctx.rules, b) &&
      ab.ok &&
      ba.ok &&
      ab.sack === null &&
      ba.sack === null &&
      ab.capture === null &&
      ba.capture === null &&
      !ab.stacked &&
      !ba.stacked
      ? { ok: true }
      : { ok: false, reason: 'ERR_MOVEMENT_INVALID_SWAP', params: {} };
  },
  apply(state, { unit, other, civ }, ctx) {
    const a = state.units[unit]!;
    const b = state.units[other]!;
    const ab = step(state, ctx, a, a.tile, b.tile, a.moves, b.id);
    const ba = step(state, ctx, b, b.tile, a.tile, b.moves, a.id);
    if (!ab.ok || !ba.ok) return;
    const tiles = [a.tile, b.tile];
    enter(state, ctx, a, tiles[1]!, ab.left);
    enter(state, ctx, b, tiles[0]!, ba.left);
    ctx.emit({ type: 'UnitsSwapped', a: unit, b: other }, { tiles, civs: [civ], global: false });
  },
  legal(state, civ, ctx) {
    const own = Object.values(state.units).filter((unit) => unit.owner === civ);
    return own.flatMap((unit, i) =>
      own
        .slice(i + 1)
        .map((other): CommandOf<'SwapUnits'> => ({
          type: 'SwapUnits',
          unit: unit.id,
          other: other.id,
          civ,
        }))
        .filter((cmd) => swapUnits.validate(state, cmd, ctx).ok),
    );
  },
};
