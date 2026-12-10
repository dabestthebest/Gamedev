import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';

export function recordDirectWar(state: GameState, cityState: CivId, aggressor: CivId) {
  const wars = state.cityStates.states[cityState]?.directWars;
  if (wars && !wars.includes(aggressor)) {
    wars.push(aggressor);
    wars.sort((a, b) => a - b);
  }
}

export function suzerainOf(state: Readonly<GameState>, cityState: CivId) {
  const record = state.cityStates.states[cityState];
  return record && record.city !== null && state.civs[cityState]?.alive ? record.suzerain : null;
}

export function suzerainMargin(
  state: Readonly<GameState>,
  rules: Ruleset,
  cityState: CivId,
  civ: CivId,
) {
  const record = state.cityStates.states[cityState];
  const own = record?.envoys[civ] ?? 0;
  const incumbent = suzerainOf(state, cityState);
  const other = state.civs.reduce(
    (max, seat) =>
      seat.id !== civ && seat.kind === 'major' && seat.alive
        ? Math.max(max, record?.envoys[seat.id] ?? 0)
        : max,
    0,
  );
  return incumbent === civ
    ? { suzerain: true, margin: own - other }
    : {
        suzerain: false,
        margin: Math.max(rules.constants.CS!.CS_SUZERAIN_MIN_ENVOYS!, other + 1) - own,
      };
}

export function updateSuzerain(state: GameState, ctx: RulesContext<Ruleset>, cityState: CivId) {
  const record = state.cityStates.states[cityState];
  if (!record || record.city === null || !state.civs[cityState]?.alive) return;
  const from = record.suzerain;
  let max = ctx.rules.constants.CS!.CS_SUZERAIN_MIN_ENVOYS!;
  let leaders: CivId[] = [];
  for (const { id, kind, alive } of state.civs) {
    if (kind !== 'major' || !alive) continue;
    const count = record.envoys[id] ?? 0;
    if (count > max) {
      max = count;
      leaders = [id];
    } else if (count === max) leaders.push(id);
  }
  const to =
    from !== null && leaders.includes(from) ? from : leaders.length === 1 ? leaders[0]! : null;
  setSuzerain(state, ctx, cityState, to);
}

export function setSuzerain(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  cityState: CivId,
  to: CivId | null,
) {
  const record = state.cityStates.states[cityState]!;
  const from = record.suzerain;
  if (from === to) return;
  record.suzerain = to;
  const city = record.city === null ? undefined : state.cities[record.city];
  ctx.emit(
    { type: 'SuzerainChanged', cityState, from, to },
    {
      tiles: city ? [city.tile] : [],
      civs: [cityState, ...[from, to].filter((id) => id !== null)],
      global: false,
    },
  );
}
