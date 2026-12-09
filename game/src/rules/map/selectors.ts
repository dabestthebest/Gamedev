import { tileNeighbour } from '#core/hex.ts';
import type { Dir, TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { Tile } from '#rules/state/types.ts';

type MapView = Pick<Readonly<GameState>, 'map'>;
const impassableWonders = new Set([
  'nw.mount_kilimanjaro',
  'nw.torres_del_paine',
  'nw.matterhorn',
  'nw.cerro_de_potosi',
  'nw.uluru',
]);

export const tileAt = ({ map }: MapView, tile: TileIndex) =>
  Number.isInteger(tile) && tile >= 0 ? map.tiles[tile] : undefined;
export const isWaterTerrain = (terrain: Tile['terrain']) =>
  terrain === 'ter.coast' || terrain === 'ter.ocean' || terrain === 'ter.lake';
export const isWater = (state: MapView, tile: TileIndex) => {
  const value = tileAt(state, tile);
  return !!value && isWaterTerrain(value.terrain);
};
export const isLand = (state: MapView, tile: TileIndex) =>
  !!tileAt(state, tile) && !isWater(state, tile);
export const isShallowWater = (state: MapView, tile: TileIndex) => {
  const terrain = tileAt(state, tile)?.terrain;
  return terrain === 'ter.coast' || terrain === 'ter.lake';
};
export const isImpassableTerrain = (tile: Tile) =>
  tile.relief === 'mountain' ||
  tile.feature === 'feat.ice' ||
  (tile.naturalWonder !== null && impassableWonders.has(tile.naturalWonder));
export const isImpassable = (state: MapView, tile: TileIndex) => {
  const value = tileAt(state, tile);
  return !value || isImpassableTerrain(value);
};
export const isPassable = (state: MapView, tile: TileIndex) => !isImpassable(state, tile);
export const isPassableLand = (state: MapView, tile: TileIndex) =>
  isLand(state, tile) && isPassable(state, tile);
export const isWorkable = (
  state: Pick<GameState, 'map' | 'cities' | 'districts' | 'wonders'>,
  tile: TileIndex,
) => {
  const city = tileAt(state, tile)?.city;
  return (
    isPassable(state, tile) &&
    !(city != null && state.cities[city]?.tile === tile) &&
    !state.districts.byTile[tile] &&
    !state.wonders.sites[tile] &&
    !Object.values(state.wonders.built).some((wonder) => wonder.tile === tile)
  );
};
export const neighbour = ({ map }: MapView, tile: TileIndex, dir: Dir) =>
  tileNeighbour(tile, dir, map.width, map.height);
export function neighbours(state: MapView, tile: TileIndex): TileIndex[] {
  const result: TileIndex[] = [];
  for (let dir = 0; dir < 6; dir++) {
    const n = neighbour(state, tile, dir as Dir);
    if (n !== null) result.push(n);
  }
  return result;
}
export const riverEdges = (state: MapView, tile: TileIndex) => tileAt(state, tile)?.rivers ?? 0;
export const hasRiver = (state: MapView, tile: TileIndex) => riverEdges(state, tile) !== 0;
export function riverBetween(state: MapView, a: TileIndex, b: TileIndex) {
  if (!tileAt(state, a) || !tileAt(state, b)) return false;
  const mask = riverEdges(state, a);
  for (let dir = 0; dir < 6; dir++)
    if (mask & (1 << dir) && neighbour(state, a, dir as Dir) === b) return true;
  return false;
}
export const hasFreshWater = (
  state: MapView,
  tile: TileIndex,
  view = (at: TileIndex) => tileAt(state, at),
) =>
  isLand(state, tile) &&
  (hasRiver(state, tile) ||
    neighbours(state, tile).some((n) => {
      const value = view(n);
      return value?.terrain === 'ter.lake' || value?.feature === 'feat.oasis';
    }));
export const isCoastal = (
  state: MapView,
  tile: TileIndex,
  view = (at: TileIndex) => tileAt(state, at),
) =>
  isLand(state, tile) &&
  neighbours(state, tile).some((n) => {
    const terrain = view(n)?.terrain;
    return terrain === 'ter.coast' || terrain === 'ter.ocean';
  });

export function pathDistances(state: MapView, sources: readonly TileIndex[], maxSteps: number) {
  const distance = new Map<TileIndex, number>();
  const queue: TileIndex[] = [];
  for (const tile of sources)
    if (!distance.has(tile) && isPassableLand(state, tile)) {
      distance.set(tile, 0);
      queue.push(tile);
    }
  for (const tile of queue) {
    const d = distance.get(tile)! + 1;
    if (d > maxSteps) continue;
    for (const n of neighbours(state, tile))
      if (!distance.has(n) && isPassableLand(state, n)) {
        distance.set(n, d);
        queue.push(n);
      }
  }
  return distance;
}
export const landmassSize = ({ map }: MapView, id: number) =>
  id > 0 ? map.tiles.filter((tile) => tile.landmass === id).length : 0;

export function baseTileValue(rules: Ruleset, tile: Tile) {
  if (tile.terrain === 'ter.snow' || isImpassableTerrain(tile)) return -2;
  let value = 0;
  for (const id of [
    tile.terrain,
    tile.relief === 'hills' ? 'ter.hills' : null,
    tile.feature,
    tile.resource,
  ]) {
    if (id === null) continue;
    const yields = rules.records[id]?.yields as Record<string, number> | undefined;
    value += 3 * (yields?.food ?? 0) + 3 * (yields?.production ?? 0) + (yields?.gold ?? 0);
  }
  return Math.trunc(value / 10);
}
