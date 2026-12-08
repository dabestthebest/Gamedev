import { SYSTEMS, SLICE_KEYS } from '#rules/_generated/registry.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { checkCoreInvariants } from '#rules/state/invariants.ts';
import { makeDispatch } from '#rules/engine/dispatch.ts';
import { LOGGED_EVENTS } from '#rules/engine/logged.ts';
import type { EngineSystem, RulesContext } from '#rules/engine/types.ts';

export { canonicalJson, hashState } from '#core/hash.ts';
export { createContext, createDerivedCache } from '#rules/engine/transaction.ts';
export type { Command, GameEvent, GameState } from '#rules/_generated/registry.ts';

const systems: readonly EngineSystem[] = SYSTEMS;

export function checkInvariants(state: Readonly<GameState>, ctx: RulesContext) {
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
