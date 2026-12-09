import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import type { RulesContext, Validation } from '#rules/engine/types.ts';
import { isWater, isWorkable } from '#rules/map/selectors.ts';
import type { CivId } from '#rules/state/ids.ts';
import type { Unit } from '#rules/state/types.ts';
import { addRoad } from './roads.ts';

function scope(state: Readonly<GameState>, at: TileIndex) {
  const owner = state.map.tiles[at]!.owner;
  return { tiles: [at], civs: owner === null ? [] : [owner], global: false };
}

export function repairImprovementAt(state: GameState, ctx: RulesContext<Ruleset>, at: TileIndex) {
  const tile = state.map.tiles[at];
  if (!tile?.improvement || !tile.pillaged) return false;
  tile.pillaged = false;
  const audience = scope(state, at);
  ctx.emit({ type: 'ImprovementRepaired', tile: at, improvement: tile.improvement }, audience);
  ctx.emit({ type: 'TileChanged', tile: at, fields: ['pillaged'] }, audience);
  return true;
}

const refuse = (reason: string, params: Record<string, string> = {}): Validation => ({
  ok: false,
  reason,
  params,
});

function validate(
  state: Readonly<GameState>,
  unit: Readonly<Unit>,
  type: 'BuildRoad' | 'RepairImprovement',
): Validation {
  const road = type === 'BuildRoad';
  const builder = unit.type === 'unit.builder';
  if (!builder && unit.type !== 'unit.legion') return refuse('ERR_TILES_UNIT_CANNOT');
  if (road && !builder && unit.charges <= 0) return refuse('ERR_TILES_NO_CHARGES');
  if (unit.moves <= 0) return refuse('ERR_TILES_NO_MOVES');
  if (road && builder && !state.tech.civs[unit.owner]?.known.includes('tech.the_wheel'))
    return refuse('ERR_TILES_TECH_REQUIRED', { tech: 'tech.the_wheel' });
  const tile = state.map.tiles[unit.tile]!;
  if (tile.owner !== unit.owner && (!road || tile.owner !== null))
    return refuse('ERR_TILES_NOT_OWN_TILE');
  if (!isWorkable(state, unit.tile) || tile.naturalWonder)
    return refuse('ERR_TILES_TILE_UNAVAILABLE');
  const water = isWater(state, unit.tile);
  if (
    unit.embarked !== water ||
    (water &&
      (road ||
        !builder ||
        (tile.improvement !== 'imp.fishing_boats' && tile.improvement !== 'imp.offshore_platform')))
  )
    return refuse('ERR_TILES_WRONG_DOMAIN');
  if (road ? tile.road : !tile.improvement || !tile.pillaged)
    return refuse(road ? 'ERR_TILES_HAS_ROAD' : 'ERR_TILES_NOT_PILLAGED');
  return { ok: true };
}

function infrastructure<A extends 'BuildRoad' | 'RepairImprovement'>(type: A) {
  return {
    validate(state: Readonly<GameState>, { unit }: Pick<CommandOf<'BuildRoad'>, 'unit'>) {
      return validate(state, state.units[unit]!, type);
    },
    apply(
      state: GameState,
      { unit: id }: Pick<CommandOf<'BuildRoad'>, 'unit'>,
      ctx: RulesContext<Ruleset>,
    ) {
      const unit = state.units[id]!;
      if (type === 'BuildRoad') {
        const legion = unit.type === 'unit.legion';
        addRoad(state, ctx, unit.tile, legion ? 'legion' : 'builder');
        if (legion) unit.charges--;
      } else repairImprovementAt(state, ctx, unit.tile);
      unit.moves = 0;
      if (unit.order?.kind === 'goto') unit.order = null;
    },
    legal(state: Readonly<GameState>, civ: CivId) {
      return Object.values(state.units)
        .filter((unit) => unit.owner === civ && validate(state, unit, type).ok)
        .map(({ id }) => ({ type, civ, unit: id }));
    },
  };
}

export const buildRoad = infrastructure('BuildRoad');
export const repairImprovement = infrastructure('RepairImprovement');
