import { hasRuleset } from '#rules/culture/effects.ts';
import { activeDistricts, baseDistrictType } from '#rules/districts/selectors.ts';
import type { Effect, EffectProvider } from '#rules/effects/types.ts';
import { hasRiver, neighbours } from '#rules/map/selectors.ts';

export const pantheonEffects: EffectProvider = (state, { rules }, target) => {
  if (!hasRuleset(rules) || (target.kind !== 'tile' && target.kind !== 'city')) return [];
  const city =
    target.kind === 'city'
      ? state.cities[target.city]
      : state.cities[state.map.tiles[target.tile]?.city ?? -1];
  if (!city || (target.kind === 'tile' && city.owner !== target.civ)) return [];
  const civ = city.owner;
  const id = state.religion.pantheons[civ];
  if (!id) return [];
  const effects = (rules.records[id]?.effects ?? []) as readonly Effect[];
  const source = { kind: 'pantheon', id, civ, city: null } as const;
  if (target.kind === 'tile')
    return effects
      .filter(({ when }) => when.some(({ kind }) => kind === 'tile.improvement'))
      .map((effect) => ({ effect, source }));
  const sites = Object.values(state.districts.byTile).filter(
    ({ city: owner }) => owner === city.id,
  );
  const active = activeDistricts(state, rules, city.id);
  return effects.flatMap((effect) => {
    if (effect.scope !== 'allCities') return [];
    const when = effect.when.filter(({ kind }) => kind !== 'item.era');
    if (
      !when.every(({ kind }) => {
        if (kind === 'city.holySiteOnRiver')
          return active.some(
            ({ tile, type }) =>
              baseDistrictType(rules, type) === 'dist.holy_site' && hasRiver(state, tile),
          );
        if (kind === 'city.noSpecialtyDistrict')
          return !sites.some(({ complete, type }) => complete && rules.records[type]?.specialty);
        return false;
      })
    )
      return [];
    if (effect.kind !== 'yield.perDistrictNeighbour')
      return [
        {
          effect: { ...effect, when: effect.when.filter(({ kind }) => kind === 'item.era') },
          source,
        },
      ];
    const { amount, district, terrains, features, excludeMountain } = effect.params;
    if (typeof amount !== 'number') return [];
    let count = 0;
    for (const site of active) {
      if (baseDistrictType(rules, site.type) !== district) continue;
      for (const tile of neighbours(state, site.tile)) {
        const cell = state.map.tiles[tile]!;
        if (excludeMountain && cell.relief === 'mountain') continue;
        if (
          (Array.isArray(terrains) && terrains.includes(cell.terrain)) ||
          (Array.isArray(features) && features.includes(cell.feature))
        )
          count++;
      }
    }
    return count
      ? [
          {
            effect: {
              ...effect,
              kind: 'yield.flat',
              params: { yield: effect.params.yield!, amount: amount * count },
            },
            source,
          },
        ]
      : [];
  });
};
