import { planCity, planCivTurn } from '#ai/plan.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { createContext, hashState, isVisible, rebuildVisibility } from '#rules/api.ts';
import type { GameState } from '#rules/api.ts';
import type { AIBatch } from './workerProtocol.ts';

export function planBatch(source: Readonly<GameState>, rules: Ruleset): AIBatch {
  const state = structuredClone(source);
  const ctx = createContext(rules);
  rebuildVisibility(state, ctx);
  const civ = state.meta.activeCiv;
  return { civ, commands: planCivTurn(state, civ, ctx), hashAfter: hashState(state) };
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
  return planCity(state, ctx, city, { visible: (tile) => isVisible(ctx, civ, tile) });
}
