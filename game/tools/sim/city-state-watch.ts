import { matchesCityStateFocus } from '#ai/cityStates.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { Command, createContext, GameState } from '#rules/api.ts';

type Focus = GameState['ai'][number]['focus'];

const stateType = (state: Readonly<GameState>, rules: Ruleset, id: number) => {
  const type = state.cityStates.states[id]?.type;
  return type ? rules.records[type]?.type : undefined;
};

export function cityStateWatch(ctx: ReturnType<typeof createContext<Ruleset>>) {
  let firstMatchingSix: number | null = null;
  let planned: { civ: number; turn: number; focus: Focus } | undefined;
  ctx.observeEnvoyPlacement = (state, civ, cityState, before, after) => {
    const focus =
      planned?.civ === civ && planned.turn === state.meta.turn
        ? planned.focus
        : (state.ai[civ]?.focus ?? null);
    if (
      firstMatchingSix === null &&
      before < 6 &&
      after >= 6 &&
      matchesCityStateFocus(focus, stateType(state, ctx.rules, cityState))
    )
      firstMatchingSix = state.meta.turn;
  };
  return {
    plan(civ: number, turn: number, commands: readonly Command[]) {
      const memory = commands.find((command) => command.type === 'SetAIMemory');
      planned =
        memory?.type === 'SetAIMemory' ? { civ, turn, focus: memory.memory.focus } : undefined;
    },
    result: (state: Readonly<GameState> | undefined) => ({
      firstMatchingSix,
      militaristic: Boolean(
        state &&
        Object.keys(state.cityStates.states).some(
          (id) => stateType(state, ctx.rules, Number(id)) === 'militaristic',
        ),
      ),
    }),
  };
}
