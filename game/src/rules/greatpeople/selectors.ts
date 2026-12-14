import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { greatWorkSlotFor } from '#rules/culture/greatWorks.ts';
import { activeDistricts, baseDistrictType } from '#rules/districts/selectors.ts';
import { isCoastal } from '#rules/map/selectors.ts';
import { canClaimProphet } from '#rules/religion/prophets.ts';
import type { CivId, GreatPersonId } from '#rules/state/ids.ts';
import type { City } from '#rules/state/types.ts';
import { hasClaimedProphet, offer, prophet } from './offers.ts';

export const canStillGetProphet = (state: Readonly<GameState>, rules: Ruleset, civ: CivId) =>
  canClaimProphet(state, rules, civ) &&
  !hasClaimedProphet(state, rules, civ) &&
  offer(state, rules, prophet).length > 0;

export const personSite = (rules: Ruleset, person: GreatPersonId) =>
  rules.records[person]?.site as
    | {
        kind: 'anywhere' | 'ownCity' | 'coastalCity' | 'wonderSite' | 'greatWorkSlot';
        district: string | null;
      }
    | null
    | undefined;

export function meetsSite(
  state: Readonly<GameState>,
  rules: Ruleset,
  city: City,
  person: GreatPersonId,
) {
  const site = personSite(rules, person);
  const has = (district: string) =>
    activeDistricts(state, rules, city.id).some(
      ({ type }) => baseDistrictType(rules, type) === district,
    );
  switch (site?.kind) {
    case 'ownCity':
      return !site.district || has(site.district);
    case 'coastalCity':
      return (
        isCoastal(state, city.tile) ||
        Object.values(state.districts.byTile).some(
          ({ city: owner, complete, type }) =>
            owner === city.id && complete && baseDistrictType(rules, type) === 'dist.harbor',
        )
      );
    case 'wonderSite':
      return Object.values(state.wonders.sites).some((entry) => entry.city === city.id);
    case 'greatWorkSlot':
      return greatWorkSlotFor(state, rules, city.id) !== null;
    default:
      return true;
  }
}
