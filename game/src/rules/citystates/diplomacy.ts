import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { atWar } from '#rules/movement/zoc.ts';
import type { CivId } from '#rules/state/ids.ts';
import { suzerainOf } from './suzerain.ts';

export function warTargets(state: Readonly<GameState>, cityState: CivId) {
  const record = state.cityStates.states[cityState];
  if (!record || record.city === null || !state.civs[cityState]?.alive) return [];
  const suzerain = record.suzerain;
  return state.civs.flatMap(({ id, alive, kind }) =>
    alive &&
    kind === 'major' &&
    (record.directWars.includes(id) ||
      (suzerain !== null && id !== suzerain && atWar(state, suzerain, id)))
      ? [id]
      : [],
  );
}

export function peaceAnswer(
  state: Readonly<GameState>,
  rules: Ruleset,
  cityState: CivId,
  civ: CivId,
) {
  const record = state.cityStates.states[cityState];
  const suzerain = suzerainOf(state, cityState);
  if (!record?.directWars.includes(civ) || (suzerain !== null && atWar(state, civ, suzerain)))
    return 'CS_PEACE_SUZERAIN_WAR';
  const key = `${Math.min(civ, cityState)}:${Math.max(civ, cityState)}` as const;
  const lastCombat = state.diplomacy.pairs[key]?.war?.lastCombatTurn;
  return lastCombat != null &&
    state.meta.turn - lastCombat < rules.constants.CS!.CS_PEACE_QUIET_TURNS!
    ? 'CS_PEACE_RECENT_COMBAT'
    : null;
}

export function heldEnvoysBeforeConquest(state: Readonly<GameState>, cityState: CivId, civ: CivId) {
  return state.cityStates.states[cityState]?.envoysAtConquest[civ] ?? 0;
}
