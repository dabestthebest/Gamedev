import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { suzerainEffects } from '#rules/citystates/effects.ts';
import { suzerainOf } from '#rules/citystates/suzerain.ts';
import { createContext } from '#rules/engine/transaction.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { foundedReligion, stateReligion } from '#rules/religion/founding.ts';
import type { CivId } from '#rules/state/ids.ts';
import { availableCopies } from '#rules/tiles/resources.ts';
import { routesBetween } from '#rules/trade/selectors.ts';
import { pairKey } from './contact.ts';

type Params = Readonly<Record<string, string | number>>;
type Verdict = 'liked' | 'disliked';
const neutral = { stance: 'neutral', reason: null, params: {} } as const;
const nameKey = (id: string) => id.toUpperCase().replace('.', '_') + '_NAME';

export function agendaStance(
  state: Readonly<GameState>,
  {
    rules,
    options,
  }: Pick<RulesContext<Ruleset>, 'rules'> & {
    options?: Pick<RulesContext<Ruleset>['options'], 'autoplayCiv'> | undefined;
  },
  from: CivId,
  to: CivId,
) {
  const x = state.civs[from];
  const y = state.civs[to];
  if (
    from === to ||
    !x?.leader ||
    !x.alive ||
    x.kind !== 'major' ||
    (x.isHuman && options?.autoplayCiv !== from) ||
    !y?.alive ||
    y.kind !== 'major' ||
    state.diplomacy.pairs[pairKey(from, to)]?.met == null
  )
    return neutral;
  const tuning = rules.constants.CIV;
  if (tuning?.AGENDA_LIKED_ATTITUDE === undefined) return neutral;
  const prefix = x.leader.toUpperCase().replace('.', '_');
  const result = (stance: Verdict, params: Params = {}) => ({
    stance,
    reason: `${prefix}_AGENDA_${stance.toUpperCase()}`,
    params,
  });

  switch (rules.records[x.leader]?.agenda) {
    case 'tlatoani': {
      const ctx = { ...createContext(rules), providedEffects: suzerainEffects };
      const luxuries = (civ: CivId) =>
        Object.entries(availableCopies(state, ctx, civ)).flatMap(([id, copies]) =>
          (copies ?? 0) > 0 && rules.records[id]?.class === 'luxury' ? [id] : [],
        );
      const ours = luxuries(from);
      const theirs = luxuries(to);
      const excess = theirs.length - ours.length;
      const shared = ours.filter((id) => theirs.includes(id)).length;
      if (excess >= tuning.TLATOANI_ENVY_MARGIN!) return result('disliked', { n: excess });
      if (shared >= tuning.TLATOANI_SHARED_MIN!) return result('liked', { n: shared });
      break;
    }
    case 'cheomseongdae': {
      const count = (civ: CivId) =>
        state.tech.civs[civ]?.known.filter((id) => id !== 'tech.future_tech').length ?? 0;
      const behind = count(from) - count(to);
      if (behind >= tuning.CHEOM_DISLIKED_BEHIND!) return result('disliked', { n: behind });
      if (behind <= tuning.CHEOM_LIKED_WITHIN!) return result('liked');
      break;
    }
    case 'delianLeague': {
      const seats = state.civs
        .filter(({ kind }) => kind === 'cityState')
        .sort((a, b) => a.id - b.id);
      const rival = seats.find(
        ({ id }) =>
          suzerainOf(state, id) === to && (state.cityStates.states[id]?.envoys[from] ?? 0) > 0,
      );
      if (rival)
        return result('disliked', { cs: nameKey(state.cityStates.states[rival.id]!.type) });
      const league = seats.filter(({ id }) => suzerainOf(state, id) === from);
      if (league.length && league.every(({ id }) => !state.cityStates.states[id]?.envoys[to]))
        return result('liked');
      break;
    }
    case 'workshopOfTheWorld': {
      if (routesBetween(state, from, to) > 0) return result('liked');
      const rivalRoutes = Object.values(state.trade.routes).filter(({ owner, destination }) => {
        const partner = state.cities[destination]?.owner;
        return (
          owner === to &&
          partner !== from &&
          partner !== to &&
          partner !== undefined &&
          state.civs[partner]?.kind === 'major'
        );
      });
      if (rivalRoutes.length >= tuning.WORKSHOP_DISLIKE_ROUTES!) return result('disliked');
      break;
    }
    case 'ayyubidDynasty': {
      const founded = foundedReligion(state, from);
      const faith = stateReligion(state, to);
      if (founded && faith)
        return faith === founded.id
          ? result('liked', { religion: nameKey(faith) })
          : result('disliked');
      break;
    }
    case 'optimusPrinceps': {
      const cities = Object.values(state.cities);
      const ours = cities.filter(({ owner }) => owner === from).length;
      const n = cities.filter(({ owner }) => owner === to).length;
      if (100 * n < tuning.OPTIMUS_DISLIKE_PCT! * ours) return result('disliked', { n });
      if (n >= ours) return result('liked', { n });
      break;
    }
  }
  return neutral;
}
