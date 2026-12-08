import type { Ruleset } from '#data/ruleset.ts';
import { EFFECT_PROVIDERS, SYSTEMS, SLICE_KEYS } from '#rules/_generated/registry.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { EffectProvider } from '#rules/effects/types.ts';
import { checkCoreInvariants } from '#rules/state/invariants.ts';
import { makeDispatch } from '#rules/engine/dispatch.ts';
import { LOGGED_EVENTS } from '#rules/engine/logged.ts';
import { createContext as createEngineContext } from '#rules/engine/transaction.ts';
import type { EngineSystem, RulesContext } from '#rules/engine/types.ts';

export { canonicalJson, hashState } from '#core/hash.ts';
export { createDerivedCache } from '#rules/engine/transaction.ts';
export type { Command, GameEvent, GameState } from '#rules/_generated/registry.ts';
export { stepCost } from '#rules/movement/selectors.ts';
export { reachable } from '#rules/movement/move.ts';
export {
  fogState,
  isExplored,
  isVisible,
  seenTile,
  visibleTiles,
} from '#rules/visibility/selectors.ts';
export { tileYield } from '#rules/tiles/selectors.ts';

const systems: readonly EngineSystem<Ruleset>[] = SYSTEMS;

export function createContext<R>(rules: R, options?: RulesContext<R>['options']): RulesContext<R> {
  const providers: readonly EffectProvider<R>[] = EFFECT_PROVIDERS;
  return {
    ...createEngineContext(rules, options),
    providedEffects: (state, ctx, target) =>
      providers.flatMap((provide) => provide(state, ctx, target)),
  };
}

export function checkInvariants(state: Readonly<GameState>, ctx: RulesContext<Ruleset>) {
  return [
    ...checkCoreInvariants(state, { sliceKeys: SLICE_KEYS }),
    ...systems.flatMap((system) => system.invariants.flatMap((check) => check(state, ctx))),
  ];
}

export const { applyCommand, validateCommand, legalCommands } = makeDispatch(systems, {
  logged: LOGGED_EVENTS,
  depthMax: 8,
  check(state, ctx) {
    const failures = checkInvariants(state, ctx);
    if (failures.length) throw new Error(failures.map(({ message }) => message).join('; '));
  },
});
