import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { canClaimProphet } from '#rules/religion/prophets.ts';
import type { CivId } from '#rules/state/ids.ts';
import { hasClaimedProphet, offer, prophet } from './offers.ts';

export const canStillGetProphet = (state: Readonly<GameState>, rules: Ruleset, civ: CivId) =>
  canClaimProphet(state, rules, civ) &&
  !hasClaimedProphet(state, rules, civ) &&
  offer(state, rules, prophet).length > 0;
