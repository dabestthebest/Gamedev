import { matchesCityStateFocus } from '#ai/cityStates.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { createContext, GameState } from '#rules/api.ts';

const stateType = (state: Readonly<GameState>, rules: Ruleset, id: number) => {
  const type = state.cityStates.states[id]?.type;
  return type ? rules.records[type]?.type : undefined;
};

export function cityStateWatch(ctx: ReturnType<typeof createContext<Ruleset>>) {
  let firstMatchingSix: number | null = null;
  ctx.observeEnvoyPlacement = (state, civ, cityState, before, after) => {
    if (
      firstMatchingSix === null &&
      before < 6 &&
      after >= 6 &&
      matchesCityStateFocus(state.ai[civ]?.focus ?? null, stateType(state, ctx.rules, cityState))
    )
      firstMatchingSix = state.meta.turn;
  };
  return {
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
