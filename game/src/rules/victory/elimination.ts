import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { removeUnit } from '#rules/engine/units.ts';
import type { CivId } from '#rules/state/ids.ts';

const global = { global: true, civs: [], tiles: [] };

export function checkElimination(state: GameState, ctx: RulesContext, id: CivId, by: CivId | null) {
  const civ = state.civs[id];
  if (civ?.kind !== 'major' || !civ.alive || state.map.starts[id] === undefined) return false;
  const units = Object.values(state.units).filter(({ owner }) => owner === id);
  if (
    civ.originalCapital !== null
      ? Object.values(state.cities).some(({ owner }) => owner === id)
      : units.some(({ type }) => type === 'unit.settler')
  )
    return false;
  civ.alive = false;
  civ.eliminatedTurn = state.meta.turn;
  for (const unit of units.sort((a, b) => a.id - b.id))
    removeUnit(state, ctx, unit, 'eliminated', null);
  delete state.victory.spaceComponents[id];
  state.victory.warnings = state.victory.warnings.filter((key) => !key.startsWith(`${id}:`));
  ctx.emit({ type: 'CivEliminated', civ: id, by }, global);
  return true;
}
