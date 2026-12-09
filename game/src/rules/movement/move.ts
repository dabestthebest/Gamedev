import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import type { CommandHandler, RulesContext } from '#rules/engine/types.ts';
import { removeUnit, transferUnit } from '#rules/engine/units.ts';
import { isWater, neighbours } from '#rules/map/selectors.ts';
import type { Unit } from '#rules/state/types.ts';
import { refreshCiv } from '#rules/visibility/memory.ts';
import { isVisible } from '#rules/visibility/selectors.ts';
import { stepCost } from './selectors.ts';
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

function step(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  unit: Unit,
  from: TileIndex,
  to: TileIndex,
  moves: number,
  ignore?: number,
) {
  const fail = (reason: string) => ({ ok: false as const, reason, params: {} });
  if (unit.movementLocked) return fail('ERR_MOVEMENT_LOCKED');
  if (!neighbours(state, from).includes(to)) return fail('ERR_MOVEMENT_INVALID_PATH');
  const layer = slot(ctx.rules, unit);
  if (layer === 'trader') return fail('ERR_UNITS_TRADER_NO_MOVE');
  const cost = stepCost(state, ctx, unit.id, from, to);
  if (!cost || isWater(state, to) || layer === 'ship') return fail('ERR_MOVEMENT_IMPASSABLE');
  const { owner, city, improvement } = state.map.tiles[to]!;
  const district = state.districts.byTile[to];
  const districtOwner = district && state.cities[district.city]?.owner;
  const foreignEncampment = district?.type === 'dist.encampment' && districtOwner !== unit.owner;
  if (foreignEncampment && !canOccupyEncampment(state, ctx.rules, unit, to))
    return fail('ERR_MOVEMENT_OCCUPIED');
  if (owner !== null && owner !== unit.owner) {
    if (city !== null && state.cities[city]?.tile === to) return fail('ERR_MOVEMENT_OCCUPIED');
    const a = unit.owner;
    const b = owner;
    const pair = state.diplomacy.pairs[`${Math.min(a, b)}:${Math.max(a, b)}`];
    if (
      state.civs[b]?.kind === 'major' &&
      !(
        pair?.status === 'war' ||
        pair?.alliance ||
        state.diplomacy.views[`${b}>${a}`]?.openBorders ||
        (foreignEncampment && districtOwner === owner)
      )
    )
      return fail('ERR_MOVEMENT_BORDERS');
  }
  if (improvement === 'imp.barbarian_camp' && layer !== 'military')
    return fail('ERR_WORLD_CAMP_CIVILIAN');
  if (moves === 0 || (cost.total > moves && moves !== unit.maxMoves))
    return fail('ERR_MOVEMENT_NOT_ENOUGH_MOVES');
  let stacked = false;
  for (const other of Object.values(state.units)) {
    if (other.tile !== to || other.id === unit.id || other.id === ignore) continue;
    const otherLayer = slot(ctx.rules, other);
    if (otherLayer === 'trader') continue;
    if (other.owner !== unit.owner) {
      if (!canCapture(state, ctx.rules, unit, other)) return fail('ERR_MOVEMENT_OCCUPIED');
    } else if (layer === otherLayer) stacked = true;
  }
  const zoc = zocEffect(state, ctx.rules, unit, to);
  return {
    ok: true as const,
    left: zoc === 'stop' ? 0 : Math.max(0, moves - cost.total),
    lock: zoc === 'lock',
    stacked,
  };
}

function firstStep(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  unit: Unit,
  path: readonly TileIndex[],
) {
  let from = unit.tile;
  let moves = unit.moves;
  let first: ReturnType<typeof step> | undefined;
  for (const to of path) {
    const result = step(state, ctx, unit, from, to, moves);
    first ??= result;
    if (!result.ok) break;
    if (!result.stacked) return first;
    if (result.lock) break;
    from = to;
    moves = result.left;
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
  const best = new Map<TileIndex, { left: number; path: TileIndex[] }>([
    [unit.tile, { left: unit.moves, path: [] }],
  ]);
  const todo = [unit.tile];
  for (const from of todo) {
    const current = best.get(from)!;
    for (const to of neighbours(state, from)) {
      if (!canEnter(to)) continue;
      const result = step(state, ctx, unit, from, to, current.left);
      if (!result.ok || result.left <= (best.get(to)?.left ?? -1)) continue;
      const next = { left: result.left, path: [...current.path, to] };
      best.set(to, next);
      if (!result.stacked) ends.set(to, next);
      if (result.left > 0 && !result.lock) todo.push(to);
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
  unit.tile = tile;
  unit.moves = left;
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
  if (unit.embarked && !isWater(state, tile)) {
    unit.embarked = false;
    unit.maxMoves =
      Number(ctx.rules.records[unit.type]?.moves ?? unit.maxMoves) + unit.movesBonus * 4;
  }
  enter(state, ctx, unit, tile, Math.min(unit.maxMoves, Math.max(0, unit.moves - cost)));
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

export const moveUnit: CommandHandler<CommandOf<'MoveUnit'>, Ruleset> = {
  validate(state, { unit: id, path }, ctx) {
    return firstStep(state, ctx, state.units[id]!, path);
  },
  apply(state, { unit: id, path }, ctx) {
    const unit = state.units[id]!;
    const fromOrder = unit.order?.kind ?? 'none';
    const walked: TileIndex[] = [];
    const tiles = [unit.tile];
    for (let i = 0; i < path.length; i++) {
      const result = firstStep(state, ctx, unit, path.slice(i));
      if (!result.ok) break;
      const hidden = Object.values(state.units).filter(
        (u) =>
          u.owner !== unit.owner &&
          slot(ctx.rules, u) === 'military' &&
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
          state.world.villages.includes(to) ||
          hidden.some((u) => isVisible(ctx, unit.owner, u.tile)))
      )
        break;
    }
    const pending = path.slice(walked.length);
    unit.order = pending.length ? { kind: 'goto', target: pending.at(-1)!, path: pending } : null;
    const scope = { tiles, civs: [unit.owner], global: false };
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
    const order = unit.order?.kind ?? 'none';
    if (fromOrder !== order)
      ctx.emit({ type: 'UnitOrderChanged', unit: id, from: fromOrder, order }, scope);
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
    const ab = step(state, ctx, a, a.tile, b.tile, a.moves, b.id);
    const ba = step(state, ctx, b, b.tile, a.tile, b.moves, a.id);
    return a.owner === b.owner &&
      slot(ctx.rules, a) === slot(ctx.rules, b) &&
      ab.ok &&
      ba.ok &&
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
