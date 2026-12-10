import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import type { CommandHandler, Validation } from '#rules/engine/types.ts';
import type { CivId, DedicationId } from '#rules/state/ids.ts';
import { eraAudience } from './world.ts';

const refuse = (reason: string): Validation => ({ ok: false, reason, params: {} });
export const pendingDedications = (state: Readonly<GameState>, civ: CivId) =>
  state.eras.civs[civ]?.dedicationChoice ?? 0;

export const chooseDedication: CommandHandler<CommandOf<'ChooseDedication'>, Ruleset> = {
  validate(state, { civ, dedications }, { rules }) {
    const count = pendingDedications(state, civ);
    if (!count) return refuse('ERR_DEDICATION_NOT_PENDING');
    if (dedications.length !== count) return refuse('ERR_DEDICATION_COUNT');
    if (dedications.some((id) => !rules.order.ded?.includes(id)))
      return refuse('ERR_DEDICATION_UNKNOWN');
    if (new Set(dedications).size !== count) return refuse('ERR_DEDICATION_DUPLICATE');
    return { ok: true };
  },
  apply(state, { civ, dedications }, ctx) {
    const data = state.eras.civs[civ]!;
    data.dedications = [...dedications].sort();
    data.dedicationChoice = 0;
    ctx.emit(
      { type: 'DedicationChosen', civ, dedications: data.dedications },
      eraAudience(state, civ, true),
    );
  },
  legal(state, civ, { rules }) {
    const ids = (rules.order.ded ?? []) as DedicationId[];
    const choose = (count: number, start: number): DedicationId[][] =>
      count === 0
        ? [[]]
        : ids
            .slice(start)
            .flatMap((id, index) =>
              choose(count - 1, start + index + 1).map((rest) => [id, ...rest]),
            );
    const count = pendingDedications(state, civ);
    return count > 0
      ? choose(count, 0).map((dedications) => ({ type: 'ChooseDedication', civ, dedications }))
      : [];
  },
};
