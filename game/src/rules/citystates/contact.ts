import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import { visibleTiles } from '#rules/visibility/selectors.ts';

export function meetVisibleCityStates(state: GameState, ctx: RulesContext<Ruleset>, civ: CivId) {
  if (state.civs[civ]?.kind !== 'major' || !state.civs[civ]?.alive) return;
  const visible = new Set(visibleTiles(ctx, civ));
  const seen = new Set<CivId>();
  for (const tile of visible) {
    const owner = state.map.tiles[tile]?.owner;
    if (owner != null) seen.add(owner);
  }
  for (const { owner, tile } of Object.values(state.units)) {
    if (visible.has(tile)) seen.add(owner);
  }
  for (const { id, alive, kind } of state.civs) {
    if (kind !== 'cityState' || !alive || !seen.has(id)) continue;
    const record = state.cityStates.states[id];
    if (
      !record ||
      Object.hasOwn(record.quests, civ) ||
      state.diplomacy.pairs[`${Math.min(id, civ)}:${Math.max(id, civ)}`]?.met != null
    )
      continue;
    record.quests[civ] = null;
    const first = record.firstMet === null;
    const scope = { tiles: [], civs: [civ], global: false };
    ctx.emit({ type: 'CityStateMet', cityState: id, civ, first }, scope);
    if (!first) continue;
    record.firstMet = civ;
    const count = ctx.rules.constants.CS!.CS_FIRST_MEET_ENVOYS!;
    record.envoys[civ] = (record.envoys[civ] ?? 0) + count;
    ctx.emit({ type: 'EnvoysEarned', civ, count, source: 'firstMeet' }, scope);
    ctx.emit({ type: 'EnvoysSent', civ, cityState: id, count }, scope);
  }
}
