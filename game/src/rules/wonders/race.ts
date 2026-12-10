import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { City, QueueItem } from '#rules/state/types.ts';

export function warnWonderRaces(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  production: (city: City, item: Extract<QueueItem, { kind: 'wonder' }>) => number,
) {
  const sites = Object.entries(state.wonders.sites)
    .map(([tile, site]) => ({ tile: Number(tile), site, city: state.cities[site.city]! }))
    .sort((a, b) => a.city.owner - b.city.owner || a.city.id - b.city.id || a.tile - b.tile);
  const limit = ctx.rules.constants.DIST?.WONDER_WARNING_TURNS ?? 3;
  for (const { tile, city, site } of sites) {
    const item = city.queue[0];
    if (item?.kind !== 'wonder' || item.tile !== tile) continue;
    const amount = production(city, item);
    if (amount <= 0) continue;
    const cost = ctx.rules.records[site.wonder]!.cost as number;
    const turnsLeft = Math.ceil((cost - site.progress) / amount);
    if (turnsLeft > limit) continue;
    for (const { city: contender, site: other } of sites) {
      const civ = contender.owner;
      if (
        other.wonder !== site.wonder ||
        civ === city.owner ||
        state.civs[civ]?.kind !== 'major' ||
        state.diplomacy.pairs[`${Math.min(civ, city.owner)}:${Math.max(civ, city.owner)}`]?.met ==
          null
      )
        continue;
      ctx.emit(
        { type: 'WonderRaceWarning', civ, wonder: site.wonder, rival: city.owner, turnsLeft },
        { civs: [civ], tiles: [], global: false },
      );
    }
  }
}
