import { AI_POWER_X100 } from '#core/_generated/tables.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { CivId } from '#rules/state/ids.ts';

export { hasFreeResourceSlot, requiredResource, shortages } from './supply.ts';
export { upgradePreview } from './upgrades.ts';

export function militaryPower(state: Readonly<GameState>, rules: Ruleset, civ: CivId) {
  return Object.values(state.units).reduce((sum, unit) => {
    const row = rules.records[unit.type];
    const cls = row?.class;
    return unit.owner === civ &&
      unit.hp > 0 &&
      typeof cls === 'string' &&
      rules.records[cls]?.military === true
      ? sum + Math.floor(((AI_POWER_X100[Math.min(150, Number(row?.cs))] ?? 0) * unit.hp) / 100)
      : sum;
  }, 0);
}
