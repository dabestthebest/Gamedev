import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { ActiveEffect, Effect, EffectProvider } from '#rules/effects/types.ts';

export const wonderEffects: EffectProvider = (state, ctx, target) => {
  const rules = ctx.rules as Ruleset;
  const city = target.kind === 'city' ? state.cities[target.city] : undefined;
  const unit = target.kind === 'unit' ? state.units[target.unit] : undefined;
  const civ = 'civ' in target ? target.civ : (city?.owner ?? unit?.owner);
  if (civ === undefined) return [];
  const axial = (tile: number) => toAxial(tileOffset(tile, state.map.width));
  return Object.entries(state.wonders.built).flatMap(([id, wonder]): ActiveEffect[] => {
    if (state.cities[wonder.city]?.owner !== civ) return [];
    const effects = (rules.records[id]?.effects ?? []) as Effect[];
    const source = { kind: 'wonder' as const, id, city: wonder.city, civ };
    if (target.kind === 'tile') {
      const tile = state.map.tiles[target.tile];
      return effects.flatMap((effect) => {
        if (effect.scope === 'thisTile' && target.tile === wonder.tile) return [{ effect, source }];
        const { improvement, yield: yieldKind, amount } = effect.params;
        if (
          effect.kind !== 'yield.perTile' ||
          effect.scope !== 'thisCity' ||
          tile?.city !== wonder.city ||
          tile.owner !== civ ||
          tile.pillaged ||
          tile.improvement === null ||
          tile.improvement !== improvement ||
          typeof yieldKind !== 'string' ||
          typeof amount !== 'number'
        )
          return [];
        return [
          {
            effect: {
              ...effect,
              kind: 'yield.flat',
              scope: 'thisTile',
              params: { yield: yieldKind, amount },
            },
            source,
          },
        ];
      });
    }
    return effects
      .filter(({ scope, kind, params }) => {
        switch (scope) {
          case 'civ':
            return target.kind === 'civ';
          case 'units':
            return target.kind === 'unit' || (target.kind === 'civ' && kind === 'charges.flat');
          case 'thisCity':
            return city?.id === wonder.city;
          case 'allCities':
            return city !== undefined;
          case 'citiesInRange':
            return (
              city !== undefined &&
              (params.excludeSource !== true || city.id !== wonder.city) &&
              hexDistance(axial(city.tile), axial(wonder.tile)) <=
                (typeof params.range === 'number'
                  ? params.range
                  : (rules.constants.DIST?.AOE_RANGE ?? 6))
            );
          default:
            return false;
        }
      })
      .map((effect) => ({ effect, source }));
  });
};
