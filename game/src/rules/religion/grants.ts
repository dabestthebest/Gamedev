import type { GameState } from '#rules/_generated/registry.ts';
import type { CivId } from '#rules/state/ids.ts';

export function grantFaith(state: GameState, civ: CivId, amount: number) {
  state.civs[civ]!.faith += amount;
}
