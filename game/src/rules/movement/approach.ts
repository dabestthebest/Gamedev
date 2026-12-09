import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId, UnitId } from '#rules/state/ids.ts';
import { isVisible } from '#rules/visibility/selectors.ts';

export function reportBarbarianApproach(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  unit: UnitId,
  owner: CivId,
  tile: TileIndex,
  from: TileIndex | null,
) {
  if (state.civs[owner]?.kind !== 'barbarian') return;
  const radius = ctx.rules.constants.WORLD?.BARB_APPROACH_DISTANCE ?? 3;
  const axial = (index: TileIndex) => toAxial(tileOffset(index, state.map.width));
  const end = axial(tile);
  const start = from === null ? null : axial(from);
  for (const civ of state.civs) {
    if (!civ.alive || civ.kind !== 'major' || !isVisible(ctx, civ.id, tile)) continue;
    let nowNear = false;
    let wasNear = false;
    for (const [index, entry] of state.map.tiles.entries()) {
      if (entry.owner !== civ.id) continue;
      const owned = axial(index);
      nowNear ||= hexDistance(end, owned) <= radius;
      wasNear ||= start !== null && hexDistance(start, owned) <= radius;
      if (wasNear) break;
    }
    if (nowNear && !wasNear) {
      ctx.emit(
        { type: 'BarbarianApproaching', civ: civ.id, unit, tile },
        { tiles: [], civs: [civ.id], global: false },
      );
    }
  }
}
