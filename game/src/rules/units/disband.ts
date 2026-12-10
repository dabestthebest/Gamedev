import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import type { CommandHandler } from '#rules/engine/types.ts';
import { removeUnit } from '#rules/engine/units.ts';
import type { Unit } from '#rules/state/types.ts';

const isLevied = (state: Readonly<GameState>, unit: Unit) =>
  Object.values(state.cityStates.states).some(
    ({ levy }) =>
      levy?.by === unit.owner && levy.until > state.meta.turn && levy.units.includes(unit.id),
  );

export const disband: CommandHandler<CommandOf<'DisbandUnit'>, Ruleset> = {
  validate: (state, { unit }) =>
    isLevied(state, state.units[unit]!)
      ? { ok: false, reason: 'ERR_CS_LEVIED_UNIT', params: {} }
      : { ok: true },
  apply: (state, { unit }, ctx) => removeUnit(state, ctx, state.units[unit]!, 'disbanded', null),
  legal: (state, civ) =>
    Object.values(state.units)
      .filter((unit) => unit.owner === civ && !isLevied(state, unit))
      .map(({ id: unit }) => ({ type: 'DisbandUnit', civ, unit })),
};
