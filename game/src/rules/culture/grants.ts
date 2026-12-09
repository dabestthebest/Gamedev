import type { GameState } from '#rules/_generated/registry.ts';
import type { CivId } from '#rules/state/ids.ts';

export function grantCulture(state: GameState, civ: CivId, amount: number) {
  const culture = (state.culture.civs[civ] ??= {
    culture: 0,
    lifetime: 0,
    policies: [],
    freePolicies: 0,
    treesCompleted: [],
  });
  culture.culture += amount;
  culture.lifetime += amount;
}
