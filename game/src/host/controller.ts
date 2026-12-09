import type { Ruleset } from '#data/ruleset.ts';
import {
  applyCommand,
  createContext,
  createGame,
  fogState,
  hashState,
  legalCommands,
  rebuildVisibility,
} from '#rules/api.ts';
import type { Command, GameEvent, GameSetup } from '#rules/api.ts';
import { planBatch } from './syncAIHost.ts';
import type { AIBatch, AIHost } from './workerProtocol.ts';

export function createController(setup: GameSetup, rules: Ruleset, ai?: AIHost) {
  const newContext = () => createContext(rules, { checkInvariants: true, allowDebug: false });
  let ctx = newContext();
  let { state } = createGame(setup, ctx);
  const human = state.civs.find((civ) => civ.isHuman)?.id ?? 0;
  const errors: string[] = [];
  let busy = false;
  const blocked = () => ({ ok: false, reason: 'ERR_TURN_AI_IN_PROGRESS', params: {} }) as const;
  function applyBatch(batch: AIBatch): GameEvent[] | null {
    if (batch.civ !== state.meta.activeCiv || batch.commands.at(-1)?.type !== 'EndTurn')
      return null;
    const copy = structuredClone(state);
    const copyCtx = newContext();
    rebuildVisibility(copy, copyCtx);
    const events: GameEvent[] = [];
    for (const command of batch.commands) {
      if (command.civ !== batch.civ) return null;
      const result = applyCommand(copy, command, copyCtx);
      if (!result.ok) return null;
      events.push(...result.events);
    }
    if (hashState(copy) !== batch.hashAfter) return null;
    state = copy;
    ctx = copyCtx;
    return events;
  }
  function syncBatch() {
    const events = applyBatch(planBatch(state, rules));
    if (!events) throw new Error('Synchronous AI divergence');
    return events;
  }
  const needsAI = () => state.meta.phase === 'ai' && state.meta.activeCiv !== human;
  return {
    human,
    errors,
    get state(): Readonly<typeof state> {
      return state;
    },
    fog: (tile: number) => fogState(state, ctx, human, tile),
    legal: () => (busy ? [] : legalCommands(state, human, ctx)),
    dispatch(command: Command) {
      if (busy) return blocked();
      const result = applyCommand(state, command, ctx);
      if (!result.ok || command.type !== 'EndTurn') return result;
      while (needsAI()) result.events.push(...syncBatch());
      return result;
    },
    async dispatchAsync(command: Command) {
      if (busy) return blocked();
      const result = applyCommand(state, command, ctx);
      if (!result.ok || command.type !== 'EndTurn') return result;
      busy = true;
      try {
        while (needsAI()) {
          if (ai) {
            try {
              const events = applyBatch(await ai.plan(state));
              if (events) {
                result.events.push(...events);
                continue;
              }
              errors.push(`divergence: AI batch for civ ${state.meta.activeCiv}`);
            } catch (error) {
              errors.push(String(error));
            }
            ai.dispose();
            ai = undefined;
          }
          result.events.push(...syncBatch());
        }
      } finally {
        busy = false;
      }
      return result;
    },
    dispose() {
      ai?.dispose();
    },
  };
}
