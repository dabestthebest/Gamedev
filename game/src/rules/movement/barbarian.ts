import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { CivId } from '#rules/state/ids.ts';
import type { City, Unit } from '#rules/state/types.ts';
import { atWar } from './zoc.ts';

export function isCampGuard(state: Readonly<GameState>, unit: Unit) {
  return state.world.camps[unit.tile]?.guard === unit.id;
}

export function barbarianBorderProtected(
  state: Readonly<GameState>,
  rules: Ruleset,
  unit: Unit,
  owner: CivId | null,
) {
  if (
    state.civs[unit.owner]?.kind !== 'barbarian' ||
    owner === null ||
    !state.civs[owner]?.isHuman ||
    state.world.homes[unit.id]?.kind === 'city'
  )
    return false;
  const difficulty = state.meta.setup.difficulty;
  const configured = rules.records[difficulty]?.barbarianBorderTurn;
  return (
    state.meta.turn <
    (typeof configured === 'number' ? configured : difficulty === 'diff.chieftain' ? 20 : 0)
  );
}

export function canSackCity(state: Readonly<GameState>, rules: Ruleset, unit: Unit, city: City) {
  const cls = rules.records[unit.type]?.class;
  return (
    state.civs[unit.owner]?.kind === 'barbarian' &&
    atWar(state, unit.owner, city.owner) &&
    !barbarianBorderProtected(state, rules, unit, city.owner) &&
    cls !== 'uclass.ranged' &&
    cls !== 'uclass.siege' &&
    cls !== 'uclass.naval_ranged' &&
    typeof cls === 'string' &&
    rules.records[cls]?.military === true
  );
}
