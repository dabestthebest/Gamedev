import { debugTurn, planAutomation, planCity, planCivTurn } from '#ai/plan.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { createContext, hashState, rebuildVisibility } from '#rules/api.ts';
import type { GameState } from '#rules/api.ts';
import type { AIBatch } from './workerProtocol.ts';

export { planAutomation };

export function planBatch(
  source: Readonly<GameState>,
  rules: Ruleset,
  autoplayCiv?: number,
  debug = false,
  observeRoundTiming?: ReturnType<typeof createContext>['observeRoundTiming'],
): AIBatch {
  const state = structuredClone(source);
  const ctx = createContext(rules, { checkInvariants: false, allowDebug: false, autoplayCiv });
  if (observeRoundTiming) ctx.observeRoundTiming = observeRoundTiming;
  rebuildVisibility(state, ctx);
  const civ = state.meta.activeCiv;
  const info = debug ? debugTurn(civ, state.meta.turn) : null;
  return {
    civ,
    commands: planCivTurn(state, civ, ctx, info ?? undefined),
    hashAfter: hashState(state),
    debug: info,
  };
}

export function suggestLayout(
  source: Readonly<GameState>,
  rules: Ruleset,
  civ: number,
  id: number,
) {
  const state = structuredClone(source);
  const city = state.cities[id];
  if (city?.owner !== civ) return [];
  const ctx = createContext(rules);
  rebuildVisibility(state, ctx);
  return planCity(state, ctx, city);
}
