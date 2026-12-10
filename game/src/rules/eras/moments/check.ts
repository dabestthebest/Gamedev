import type { Ruleset } from '#data/ruleset.ts';
import type { EventType, GameEvent, GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';

export const earned = (civ: CivId | null | undefined, subject?: string | number) =>
  civ == null ? [] : [{ civ, subject: subject === undefined ? null : String(subject) }];
export function on<const T extends EventType[]>(
  types: T,
  check: (
    state: Readonly<GameState>,
    ctx: RulesContext<Ruleset>,
    event: Extract<GameEvent, { type: T[number] }>,
  ) => ReturnType<typeof earned>,
) {
  return (state: Readonly<GameState>, ctx: RulesContext<Ruleset>, event: GameEvent) =>
    types.includes(event.type)
      ? check(state, ctx, event as Extract<GameEvent, { type: T[number] }>)
      : [];
}
