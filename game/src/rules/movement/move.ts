import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import type { CommandHandler, RulesContext } from '#rules/engine/types.ts';
import { isWater, neighbours } from '#rules/map/selectors.ts';
import type { Unit } from '#rules/state/types.ts';
import { refreshCiv } from '#rules/visibility/memory.ts';
import { isVisible } from '#rules/visibility/selectors.ts';
import { stepCost } from './selectors.ts';

function slot(rules: Ruleset, unit: Unit) {
  if (unit.type === 'unit.trader') return 'trader';
  const def = rules.records[unit.type];
  const unitClass = def?.class;
  if (def?.domain === 'naval') return 'ship';
  return typeof unitClass === 'string' && rules.records[unitClass]?.military === true
    ? 'military'
    : 'civilian';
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
  if (owner !== null && owner !== unit.owner) {
    if ((city !== null && state.cities[city]?.tile === to) || district?.type === 'dist.encampment')
      return fail('ERR_MOVEMENT_OCCUPIED');
    const a = unit.owner;
    const b = owner;
    const pair = state.diplomacy.pairs[`${Math.min(a, b)}:${Math.max(a, b)}`];
    if (
      state.civs[b]?.kind === 'major' &&
      !(pair?.status === 'war' || pair?.alliance || state.diplomacy.views[`${b}>${a}`]?.openBorders)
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
    if (other.owner !== unit.owner) return fail('ERR_MOVEMENT_OCCUPIED');
    if (layer === otherLayer) stacked = true;
  }
  return { ok: true as const, left: Math.max(0, moves - cost.total), stacked };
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
      if (result.left > 0) todo.push(to);
    }
  }
  return ends;
}

function enter(state: GameState, unit: Unit, tile: TileIndex, left: number) {
  unit.tile = tile;
  unit.moves = left;
  unit.movedTurn = state.meta.turn;
  unit.fortifyTurns = 0;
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
      enter(state, unit, to, result.left);
      walked.push(to);
      tiles.push(to);
      refreshCiv(state, ctx, unit.owner, id);
      if (
        !result.stacked &&
        (state.world.villages.includes(to) ||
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
    enter(state, a, tiles[1]!, ab.left);
    enter(state, b, tiles[0]!, ba.left);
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
