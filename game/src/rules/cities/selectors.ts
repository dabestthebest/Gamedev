import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { CivId } from '#rules/state/ids.ts';
import { unitSlot } from '#rules/units/placement.ts';

export function cityStateBelowUnitCap(state: Readonly<GameState>, rules: Ruleset, civ: CivId) {
  const era = Number(rules.records[state.eras.world]?.eraIndex ?? 0);
  const constants = rules.constants.CS!;
  const cap =
    era <= 0
      ? constants.CS_UNIT_CAP_ANCIENT!
      : era < 4
        ? constants.CS_UNIT_CAP_CLASSICAL_TO_RENAISSANCE!
        : constants.CS_UNIT_CAP_INDUSTRIAL_AND_LATER!;
  return (
    Object.values(state.units).filter(
      ({ owner, type }) => owner === civ && unitSlot(rules, type) === 'military',
    ).length < cap
  );
}
