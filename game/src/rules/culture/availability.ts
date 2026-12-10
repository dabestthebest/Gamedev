import { deferredConditions, deferredEffects } from '#rules/effects/_generated/kinds.ts';
import type { Effect } from '#rules/effects/types.ts';

const cityKinds = new Set([
  'adjacency.flat',
  'amenity.flat',
  'border.pct',
  'growth.pct',
  'gpp.flat',
  'gpp.pct',
  'gpp.perDistrict',
  'housing.flat',
  'loyalty.flat',
  'loyalty.occupationImmune',
  'specialist.yield',
  'tradeRoute.yield',
  'yield.flat',
  'yield.perPopulation',
  'yield.perWonder',
  'yield.perCityState',
]);

function wired(effect: Effect) {
  switch (effect.scope) {
    case 'capital':
    case 'allCities':
      return cityKinds.has(effect.kind);
    case 'civ':
      return (
        effect.kind === 'eureka.pct' ||
        effect.kind === 'gpp.flat' ||
        effect.kind === 'gpp.pct' ||
        effect.kind === 'influence.pct' ||
        effect.kind === 'policy.cityPermille' ||
        (effect.kind === 'religionPressure.pct' &&
          effect.params.from === 'ownStateReligionCities') ||
        effect.kind === 'special' ||
        effect.kind === 'tradeRoute.capacity' ||
        effect.kind === 'tradeRoute.plunderImmune' ||
        effect.kind === 'tradeRoute.yield' ||
        (effect.kind === 'yield.fromYield' &&
          effect.params.from === 'faith' &&
          effect.params.to === 'culture') ||
        (effect.kind === 'yield.flat' && effect.params.yield === 'culture')
      );
    default:
      return false;
  }
}

export function deferredOwners(effects: readonly Effect[], grants: readonly Effect[]) {
  const owners = new Set<string>();
  for (const effect of effects) {
    const religiousPrice =
      effect.kind === 'cost.pct' &&
      ((effect.params.class === 'patronage' && effect.scope === 'civ') ||
        (effect.params.currency === 'faith' &&
          (effect.params.class === 'unitReligious' || effect.params.class === 'inquisition') &&
          (effect.scope === 'capital' || effect.scope === 'allCities' || effect.scope === 'civ')));
    const owner = deferredEffects[effect.kind];
    if (!religiousPrice) {
      if (owner) owners.add(owner);
      else if (!wired(effect)) owners.add('deferred-to-WP-063');
    }
    if (!religiousPrice && effect.kind === 'cost.pct' && effect.params.currency === 'faith') {
      owners.add('deferred-to-WP-133');
    }
    for (const { kind } of effect.when) {
      if (
        (kind === 'hasDistrict' || kind === 'city.acquired' || kind === 'city.garrisoned') &&
        (effect.scope === 'capital' || effect.scope === 'allCities')
      )
        continue;
      owners.add(deferredConditions[kind] ?? 'deferred-to-WP-063');
    }
  }
  for (const { params } of grants) {
    if (
      params.freeTech !== undefined ||
      params.eraScore !== undefined ||
      params.greatPerson !== undefined
    )
      continue;
    if (params.unit !== undefined) owners.add('deferred-to-WP-117');
    else owners.add('deferred-to-WP-063');
  }
  return [...owners].sort();
}
