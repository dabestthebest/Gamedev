import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { unitItemClass } from '#rules/cities/production.ts';
import { activeDistricts, baseDistrictType } from '#rules/districts/selectors.ts';
import { conditionEvaluators, effectAppliers } from '#rules/effects/_generated/kinds.ts';
import type { Effect } from '#rules/effects/types.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { atWar } from '#rules/movement/selectors.ts';
import type { CivId } from '#rules/state/ids.ts';
import { envoyMilitaryClasses, suzerainCivCondition } from './effects.ts';
import { envoyBenefit, envoyThresholds, metCityState } from './envoys.ts';
import { suzerainOf } from './suzerain.ts';

export function cityStateBonuses(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  viewer: CivId,
  cityState: CivId,
) {
  const seat = state.civs[viewer];
  const record = metCityState(state, viewer, cityState);
  if (!seat?.alive || seat.kind !== 'major' || !record) return null;
  const { rules } = ctx;
  const benefit = envoyBenefit(rules, record.type);
  if (!benefit) return null;
  const cities = Object.values(state.cities).filter((city) => {
    if (city.owner !== viewer) return false;
    if (!benefit.unitsOnly) return true;
    const item = city.queue[0];
    const itemClass = item?.kind === 'unit' ? unitItemClass(rules, item.id) : (item?.kind ?? null);
    return conditionEvaluators['city.producing'](envoyMilitaryClasses, itemClass);
  });
  const capital = cities.filter(({ id }) => id === seat.capital).map(({ id }) => id);
  const districtCities = cities
    .filter(({ id }) =>
      activeDistricts(state, rules, id).some(
        ({ type }) => baseDistrictType(rules, type) === benefit.district,
      ),
    )
    .map(({ id }) => id);
  const paused = atWar(state, viewer, cityState);
  const placed = record.envoys[viewer] ?? 0;
  const tiers = envoyThresholds(rules).map((envoys, index) => {
    const eligible = index === 0 ? capital : districtCities;
    return {
      envoys,
      unlocked: envoys <= placed,
      cities: eligible,
      projected: benefit.amount * eligible.length,
    };
  });
  const suzerain = suzerainOf(state, cityState) === viewer;
  const unique = ((rules.cityStates?.[record.type]?.effects ?? []) as readonly Effect[]).map(
    (effect) => {
      const { pct, each, max, count } = effect.params;
      const percentage =
        typeof pct === 'number'
          ? pct
          : effect.kind === 'yield.pctPerCount' &&
              typeof each === 'number' &&
              typeof max === 'number' &&
              count === 'greatPeopleRecruited'
            ? effectAppliers['yield.pctPerCount'](
                each,
                max,
                state.greatPeople.recruited[viewer] ?? 0,
              )
            : null;
      const conditionMet = effect.when.every((condition) =>
        suzerainCivCondition(state, ctx, viewer, condition),
      );
      return { effect, percentage, conditionMet, active: suzerain && conditionMet };
    },
  );
  return {
    ...benefit,
    paused,
    tiers,
    current: paused
      ? 0
      : tiers.reduce((sum, tier) => (tier.unlocked ? sum + tier.projected : sum), 0),
    suzerain,
    unique,
  };
}
