import type { T10 } from '#core/types.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { CivId } from '#rules/state/ids.ts';
import type { RulesContext } from './types.ts';

export function addGold(
  state: GameState,
  _ctx: RulesContext,
  civ: CivId,
  delta: T10,
  cause: string,
) {
  const seat = state.civs[civ]!;
  const gold = seat.gold + delta;
  if (gold < 0) throw new RangeError(`Negative treasury for civ ${civ}: ${cause}`);
  seat.gold = gold;
}

export function addFaith(
  state: GameState,
  _ctx: RulesContext,
  civ: CivId,
  delta: T10,
  cause: string,
) {
  const seat = state.civs[civ]!;
  const faith = seat.faith + delta;
  if (faith < 0) throw new RangeError(`Negative faith for civ ${civ}: ${cause}`);
  seat.faith = faith;
}
