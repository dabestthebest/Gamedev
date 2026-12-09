import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { isWorkable, tileAt } from '#rules/map/selectors.ts';
import type { CivId } from '#rules/state/ids.ts';
import type { YieldAmounts } from './events.ts';

export function pillageTarget(state: Readonly<GameState>, at: TileIndex) {
  const tile = tileAt(state, at);
  return tile && tile.owner !== null && !tile.pillaged && isWorkable(state, at)
    ? tile.improvement
    : null;
}

export function pillageImprovement(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  at: TileIndex,
  civ: CivId,
): YieldAmounts | null {
  const improvement = pillageTarget(state, at);
  if (!improvement) return null;
  const tile = state.map.tiles[at]!;
  tile.pillaged = true;
  ctx.emit(
    { type: 'TileChanged', tile: at, fields: ['pillaged'] },
    { tiles: [at], civs: [tile.owner!, civ], global: false },
  );
  let gold = 0;
  if (state.civs[civ]?.kind === 'major' && ctx.rules.records[improvement]?.loot === true) {
    const era = (state.tech.civs[civ]?.known ?? []).reduce((highest, tech) => {
      const id = ctx.rules.records[tech]?.era;
      const index = typeof id === 'string' ? ctx.rules.records[id]?.eraIndex : null;
      return typeof index === 'number' ? Math.max(highest, index) : highest;
    }, 0);
    const dist = ctx.rules.constants.DIST;
    gold = (dist?.PILLAGE_LOOT_BASE ?? 200) + (dist?.PILLAGE_LOOT_PER_ERA ?? 100) * era;
  }
  return { food: 0, production: 0, gold, science: 0, culture: 0, faith: 0 };
}
