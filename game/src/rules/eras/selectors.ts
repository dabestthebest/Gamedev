import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import { ageResult } from './ages.ts';

export { dedicationForecast } from './forecast.ts';

export function projectedAge(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: CivId) {
  const data = state.eras.civs[civ];
  return state.civs[civ]?.alive && data && state.eras.world !== 'era.modern'
    ? ageResult(ctx.rules, data).age
    : null;
}

export function ageLoyaltyPct(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: CivId) {
  const age = state.eras.civs[civ]?.age;
  const { ERA } = ctx.rules.constants;
  if (age === 'heroic' || age === 'golden') return ERA?.AGE_LOYALTY_PCT_GOLDEN ?? 150;
  if (age === 'dark') return ERA?.AGE_LOYALTY_PCT_DARK ?? 50;
  return ERA?.AGE_LOYALTY_PCT_NORMAL ?? 100;
}

export function lifetimeEraScore(state: Readonly<GameState>, civ: CivId) {
  return state.history.moments.reduce(
    (points, moment) => points + (moment.civ === civ ? moment.score : 0),
    0,
  );
}
