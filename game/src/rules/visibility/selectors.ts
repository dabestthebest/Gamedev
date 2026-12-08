import { decodeBitset, hasBit } from '#core/bitset.ts';
import type { TileIndex } from '#core/types.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { DerivedCache } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';

export const isVisible = (ctx: { cache: DerivedCache }, civ: CivId, tile: TileIndex) =>
  ctx.cache.visible.get(civ)?.has(tile) ?? false;

export function visibleTiles(ctx: { cache: DerivedCache }, civ: CivId): TileIndex[] {
  return [...(ctx.cache.visible.get(civ) ?? [])].sort((a, b) => a - b);
}

export function isExplored(state: Readonly<GameState>, civ: CivId, tile: TileIndex) {
  const player = state.civs[civ];
  return (
    player?.kind === 'major' &&
    !!state.map.tiles[tile] &&
    hasBit(decodeBitset(player.explored, state.map.tiles.length), tile)
  );
}

export const seenTile = (state: Readonly<GameState>, civ: CivId, tile: TileIndex) =>
  state.civs[civ]?.seen[tile];

export function fogState(
  state: Readonly<GameState>,
  ctx: { cache: DerivedCache },
  civ: CivId,
  tile: TileIndex,
) {
  if (isVisible(ctx, civ, tile)) return 'visible';
  return isExplored(state, civ, tile) ? 'fogged' : 'unexplored';
}
