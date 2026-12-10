import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { eraIndex } from '#rules/eras/ages.ts';
import type { CivId, GreatPersonId } from '#rules/state/ids.ts';

export function maxReligions(state: Readonly<GameState>, rules: Ruleset) {
  const majors = state.meta.setup.players.length;
  return state.meta.setup.religionLimit === 'onePerCiv'
    ? majors
    : rules.constants.REL!.RELIGIONS_BASE! + Math.floor(majors / 2);
}

export function openSlots(state: Readonly<GameState>, rules: Ruleset) {
  return maxReligions(state, rules) - state.greatPeople.prophetsClaimed;
}

export function prophetCost(state: Readonly<GameState>, rules: Ruleset) {
  const gp = rules.constants.GP!;
  const claimed = state.greatPeople.prophetsClaimed;
  return claimed === 0
    ? gp.PROPHET_COST_FIRST!
    : gp.PROPHET_COST_BASE! + gp.PROPHET_COST_STEP! * claimed;
}

const ownsProphet = (state: Readonly<GameState>, civ: CivId) =>
  state.religion.foundable.includes(civ) ||
  Object.values(state.religion.religions).some(({ founder }) => founder === civ);

export function canClaimProphet(state: Readonly<GameState>, rules: Ruleset, civ: CivId) {
  return (
    state.civs[civ]?.alive === true &&
    state.civs[civ]?.kind === 'major' &&
    !ownsProphet(state, civ) &&
    openSlots(state, rules) > 0 &&
    eraIndex(rules, state.eras.world) <= rules.constants.GP!.PROPHET_LAST_WORLD_ERA!
  );
}

export function recordProphetClaim(
  state: GameState,
  { civ, person }: { civ: CivId; person: GreatPersonId },
  ctx: RulesContext<Ruleset>,
) {
  if (
    !state.civs[civ]?.alive ||
    state.civs[civ]?.kind !== 'major' ||
    ctx.rules.records[person]?.class !== 'gp.great_prophet' ||
    ownsProphet(state, civ)
  )
    return;
  state.religion.foundable.push(civ);
  state.religion.foundable.sort((a, b) => a - b);
  ctx.emit({ type: 'ReligionFoundable', civ }, { civs: [civ], tiles: [], global: false });
}
