import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { isPassableLand } from '#rules/map/selectors.ts';
import type { TilesEventPayloads } from './events.ts';

export function addRoad(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  at: TileIndex,
  by: TilesEventPayloads['RoadBuilt']['by'],
) {
  if (!isPassableLand(state, at)) return false;
  const tile = state.map.tiles[at]!;
  if (tile.naturalWonder || tile.road) return false;
  tile.road = true;
  const district = state.districts.byTile[at];
  const owner = district ? (state.cities[district.city]?.owner ?? tile.owner) : tile.owner;
  const scope = { tiles: [at], civs: owner === null ? [] : [owner], global: false };
  ctx.emit({ type: 'RoadBuilt', tile: at, by }, scope);
  ctx.emit({ type: 'TileChanged', tile: at, fields: ['road'] }, scope);
  return true;
}
