import type { Ruleset } from '#data/ruleset.ts';
import type { Command, GameState, createContext } from '#rules/api.ts';
import { dedicationForecast } from '#rules/eras/selectors.ts';

export function chooseAIDedication(
  state: Readonly<GameState>,
  ctx: ReturnType<typeof createContext<Ruleset>>,
  civ: number,
  legal: readonly Command[],
) {
  const age = state.eras.civs[civ]?.age;
  const forecast = dedicationForecast(state, ctx, civ);
  type Dedication = keyof typeof forecast;
  const order = Object.keys(forecast) as Dedication[];
  const focus = state.ai[civ]?.focus;
  const atWar = state.civs.some(
    ({ id, kind, alive }) =>
      id !== civ &&
      alive &&
      kind === 'major' &&
      state.diplomacy.pairs[`${Math.min(civ, id)}:${Math.max(civ, id)}`]?.status === 'war',
  );
  const preferred =
    age !== 'golden' && age !== 'heroic'
      ? null
      : focus === 'domination' || atWar
        ? 'ded.to_arms'
        : focus === 'science'
          ? 'ded.free_inquiry'
          : focus === 'culture'
            ? 'ded.monumentality'
            : 'ded.reform_the_coinage';
  const ranked = [...order].sort(
    (a, b) => Number(b === preferred) - Number(a === preferred) || forecast[b] - forecast[a],
  );
  const picks = ranked.slice(0, state.eras.civs[civ]?.dedicationChoice ?? 0);
  return legal.find(
    (command) =>
      command.type === 'ChooseDedication' &&
      command.dedications.every((id) => picks.includes(id as Dedication)),
  );
}
