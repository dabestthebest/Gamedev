import type { Ruleset } from '#data/ruleset.ts';
import { applyCommand, createContext, createGame, fogState, legalCommands } from '#rules/api.ts';
import type { Command, GameSetup } from '#rules/api.ts';

export function createController(setup: GameSetup, rules: Ruleset) {
  const ctx = createContext(rules, { checkInvariants: true, allowDebug: false });
  const { state } = createGame(setup, ctx);
  const human = state.civs.find((civ) => civ.isHuman)?.id ?? 0;
  return {
    human,
    state: state as Readonly<typeof state>,
    fog: (tile: number) => fogState(state, ctx, human, tile),
    legal: () => legalCommands(state, human, ctx),
    dispatch(command: Command) {
      const result = applyCommand(state, command, ctx);
      if (!result.ok || command.type !== 'EndTurn') return result;
      while (state.meta.phase === 'ai' && state.meta.activeCiv !== human) {
        const civ = state.meta.activeCiv;
        const found = legalCommands(state, civ, ctx).find((action) => action.type === 'FoundCity');
        if (found) {
          const founded = applyCommand(state, found, ctx);
          if (founded.ok) result.events.push(...founded.events);
        }
        const turn = applyCommand(state, { type: 'EndTurn', civ, force: true }, ctx);
        if (!turn.ok) return turn;
        result.events.push(...turn.events);
      }
      return result;
    },
  };
}
