import { decodeBitset, hasBit } from '#core/bitset.ts';
import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { DerivedCache, RulesContext } from '#rules/engine/types.ts';
import { isPassableLand, tileAt } from '#rules/map/selectors.ts';
import type { CivId } from '#rules/state/ids.ts';

export const isVisible = (ctx: { cache: DerivedCache }, civ: CivId, tile: TileIndex) =>
  ctx.cache.visible.get(civ)?.has(tile) ?? false;

export function isLegalCampSite(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  at: TileIndex,
) {
  const tile = tileAt(state, at);
  if (
    !tile ||
    !isPassableLand(state, at) ||
    tile.landmass <= 0 ||
    tile.owner !== null ||
    tile.resource !== null ||
    tile.improvement !== null ||
    tile.city !== null ||
    state.districts.byTile[at] ||
    state.world.camps[at] ||
    state.world.villages.includes(at) ||
    Object.values(state.units).some((unit) => unit.tile === at)
  )
    return false;

  const constants = ctx.rules.constants.MAP;
  const { width } = state.map;
  const site = toAxial(tileOffset(at, width));
  const distance = (other: TileIndex) => hexDistance(site, toAxial(tileOffset(other, width)));
  return (
    state.map.tiles.filter((candidate) => candidate.landmass === tile.landmass).length >=
      (constants?.CAMP_MIN_LANDMASS ?? 10) &&
    Object.values(state.cities).every(
      (city) => distance(city.tile) >= (constants?.CAMP_MIN_DIST_CITY ?? 5),
    ) &&
    Object.values(state.world.camps).every(
      (camp) => distance(camp.tile) >= (constants?.CAMP_MIN_DIST_CAMP ?? 6),
    ) &&
    Object.entries(state.world.campBlocks).every(
      ([blocked, through]) =>
        through < state.meta.turn ||
        distance(Number(blocked)) > (constants?.CAMP_BLOCK_RADIUS ?? 4),
    ) &&
    !state.civs.some(
      ({ id, alive, kind }) => alive && kind !== 'barbarian' && isVisible(ctx, id, at),
    )
  );
}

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

export function observedTile(
  state: Readonly<GameState>,
  civ: CivId,
  tile: TileIndex,
  fog: ReturnType<typeof fogState>,
) {
  const terrain = state.map.tiles[tile];
  if (!terrain || fog === 'unexplored') return undefined;
  if (fog === 'visible') return terrain;
  const seen = seenTile(state, civ, tile);
  return seen && { ...terrain, ...seen };
}
