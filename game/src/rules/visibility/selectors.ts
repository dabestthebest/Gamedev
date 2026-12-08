import { decodeBitset, hasBit } from '#core/bitset.ts';
import type { TileIndex } from '#core/types.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { DerivedCache } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';

export function fogState(
  state: Readonly<GameState>,
  ctx: { cache: DerivedCache },
  civ: CivId,
  tile: TileIndex,
) {
  if (ctx.cache.visible.get(civ)?.has(tile)) return 'visible';
  const player = state.civs[civ];
  return player?.kind === 'major' &&
    state.map.tiles[tile] &&
    hasBit(decodeBitset(player.explored, state.map.tiles.length), tile)
    ? 'fogged'
    : 'unexplored';
}
