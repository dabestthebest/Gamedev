import { earned, on } from './check.ts';

export const check = on(['CityFounded'], (state, ctx, event) => {
  const capital = state.civs[event.civ]?.originalCapital;
  const at =
    capital == null
      ? undefined
      : (state.cities[capital]?.tile ??
        state.log.entries.find(
          (event): event is Extract<typeof event, { type: 'CityFounded' }> =>
            event.type === 'CityFounded' && event.city === capital,
        )?.tile);
  const mass = state.map.tiles[event.tile]?.landmass;
  const min = ctx.rules.constants.TECH?.EUREKA_CONTINENT_MIN_TILES ?? 30;
  return at !== undefined &&
    mass &&
    state.map.tiles[at]?.landmass !== mass &&
    state.map.tiles.filter(({ landmass }) => landmass === mass).length >= min
    ? earned(event.civ, mass)
    : [];
});
