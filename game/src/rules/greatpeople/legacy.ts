import { compareString } from '#core/sort.ts';
import { hasRuleset } from '#rules/culture/effects.ts';
import { activeDistricts } from '#rules/districts/selectors.ts';
import type { ActiveEffect, Effect, EffectProvider } from '#rules/effects/types.ts';

export const greatPersonLegacy: EffectProvider = (state, { rules }, target) => {
  if (!hasRuleset(rules) || target.kind === 'tile') return [];
  const city = target.kind === 'city' ? state.cities[target.city] : undefined;
  const civ =
    target.kind === 'civ'
      ? target.civ
      : target.kind === 'unit'
        ? state.units[target.unit]?.owner
        : city?.owner;
  if (civ === undefined || !state.civs[civ]?.alive) return [];

  const people = Object.entries(state.greatPeople.claimed)
    .filter(([, claim]) => claim.civ === civ)
    .map(([person]) => person)
    .sort(compareString);
  return people.flatMap((person) =>
    ((rules.records[person]?.legacy ?? []) as Effect[]).flatMap<ActiveEffect>((effect) => {
      const matches =
        (target.kind === 'civ' && effect.scope === 'civ') ||
        (target.kind === 'unit' && effect.scope === 'units') ||
        (city &&
          (effect.scope === 'allCities' ||
            (effect.scope === 'capital' && state.civs[civ]!.capital === city.id)));
      if (!matches) return [];
      const requirements = effect.when.filter(({ kind }) => kind === 'cityHasBuilding');
      if (
        requirements.length &&
        (!city ||
          !requirements.every(({ params }) =>
            activeDistricts(state, rules, city.id).some(({ buildings }) =>
              buildings.some(
                ({ id, pillaged }) =>
                  !pillaged &&
                  (id === params.building || rules.records[id]?.replaces === params.building),
              ),
            ),
          ))
      )
        return [];
      return [
        {
          source: { kind: 'greatPerson', id: person, civ, city: null },
          effect: requirements.length
            ? { ...effect, when: effect.when.filter(({ kind }) => kind !== 'cityHasBuilding') }
            : effect,
        },
      ];
    }),
  );
};
