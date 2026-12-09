import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { addGold } from '#rules/engine/treasury.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { neighbours } from '#rules/map/selectors.ts';
import type { CivId } from '#rules/state/ids.ts';
import { unitSlot } from '#rules/units/placement.ts';

export function civEraIndex(state: Readonly<GameState>, rules: Ruleset, civ: CivId) {
  return (state.tech.civs[civ]?.known ?? []).reduce((highest, tech) => {
    const era = rules.records[tech]?.era;
    const index = typeof era === 'string' ? rules.records[era]?.eraIndex : undefined;
    return typeof index === 'number' ? Math.max(highest, index) : highest;
  }, 0);
}

export function clearCamp(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  tile: TileIndex,
  by: CivId,
) {
  const { world } = state;
  const constants = ctx.rules.constants.WORLD;
  delete world.camps[tile];
  world.campBlocks[tile] = state.meta.turn + (constants?.CAMP_BLOCK_TURNS ?? 20);
  let gold = 0;
  if (state.civs[by]?.kind === 'major') {
    gold =
      10 *
      ((constants?.CAMP_GOLD_BASE ?? 25) +
        (constants?.CAMP_GOLD_PER_ERA ?? 10) * civEraIndex(state, ctx.rules, by));
    addGold(state, ctx, by, gold, 'camp');
    const stats = (state.stats[by] ??= {});
    stats['world.camps_cleared'] = (stats['world.camps_cleared'] ?? 0) + 1;
  }
  const scope = { tiles: [tile], civs: [by], global: false };
  ctx.emit({ type: 'TileChanged', tile, fields: ['camp'] }, scope);
  ctx.emit({ type: 'CampDestroyed', tile, by, gold }, scope);

  const axial = (at: TileIndex) => toAxial(tileOffset(at, state.map.width));
  const remaining = Object.values(world.camps).sort((a, b) => a.tile - b.tile);
  for (const [key, home] of Object.entries(world.homes)) {
    if (home.kind !== 'camp' || home.tile !== tile) continue;
    const id = Number(key);
    const unit = state.units[id];
    if (!unit) {
      delete world.homes[id];
      continue;
    }
    const naval = unitSlot(ctx.rules, unit.type) === 'ship';
    const origin = axial(unit.tile);
    let nearest: TileIndex | null = null;
    let best = Infinity;
    for (const camp of remaining) {
      if (
        naval &&
        !neighbours(state, camp.tile).some((at) => state.map.tiles[at]?.terrain === 'ter.coast')
      )
        continue;
      const distance = hexDistance(origin, axial(camp.tile));
      if (distance >= best) continue;
      nearest = camp.tile;
      best = distance;
    }
    if (nearest === null) delete world.homes[id];
    else world.homes[id] = { kind: 'camp', tile: nearest };
  }
}
