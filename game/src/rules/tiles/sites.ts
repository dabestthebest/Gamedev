import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';

export const removableFeatureAbility: Readonly<Record<string, string>> = {
  'feat.woods': 'abl.remove_woods',
  'feat.rainforest': 'abl.remove_rainforest',
  'feat.marsh': 'abl.remove_marsh',
};

export function removeImprovement(state: GameState, tile: TileIndex) {
  const target = state.map.tiles[tile];
  const fields: ('improvement' | 'pillaged')[] = [];
  if (target?.improvement != null) {
    target.improvement = null;
    fields.push('improvement');
  }
  if (target?.pillaged) {
    target.pillaged = false;
    fields.push('pillaged');
  }
  return fields;
}

export function clearTileForSite(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  tile: TileIndex,
  keepResource: boolean,
) {
  const target = state.map.tiles[tile];
  const fields: ('feature' | 'resource' | 'improvement' | 'pillaged')[] = [];
  if (!target) return fields;
  if (target.feature && Object.hasOwn(removableFeatureAbility, target.feature)) {
    target.feature = null;
    fields.push('feature');
  }
  if (!keepResource && target.resource && ctx.rules.records[target.resource]?.class === 'bonus') {
    target.resource = null;
    fields.push('resource');
  }
  fields.push(...removeImprovement(state, tile));
  return fields;
}

export function clearRazedSite(state: GameState, tile: TileIndex) {
  const target = state.map.tiles[tile]!;
  const fields: ('feature' | 'resource' | 'improvement' | 'pillaged')[] = removeImprovement(
    state,
    tile,
  );
  if (target.feature !== null) {
    target.feature = null;
    fields.push('feature');
  }
  if (target.resource !== null) {
    target.resource = null;
    fields.push('resource');
  }
  return fields;
}
