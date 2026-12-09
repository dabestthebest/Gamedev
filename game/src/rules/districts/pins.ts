import type { Ruleset } from '#data/ruleset.ts';
import type { CommandHandler } from '#rules/engine/types.ts';
import { isExplored } from '#rules/visibility/selectors.ts';
import type { DistrictsCommand } from './commands.ts';

export const setPin: CommandHandler<Extract<DistrictsCommand, { type: 'SetPin' }>, Ruleset> = {
  validate(state, { civ, tile, kind }, { rules }) {
    if (!isExplored(state, civ, tile))
      return { ok: false, reason: 'ERR_ENGINE_NO_ENTITY', params: {} };
    const pins = state.districts.pins[civ] ?? {};
    if (
      kind !== null &&
      !Object.hasOwn(pins, tile) &&
      Object.keys(pins).length >= (rules.constants.DIST?.PIN_MAX ?? 100)
    )
      return { ok: false, reason: 'ERR_DIST_PIN_LIMIT', params: {} };
    return { ok: true };
  },
  apply(state, { civ, tile, kind }) {
    const pins = state.districts.pins[civ];
    if (kind === null) {
      if (pins) delete pins[tile];
    } else {
      (state.districts.pins[civ] ??= {})[tile] = kind;
    }
  },
  legal: () => [],
};
