import { earned, on } from './check.ts';

export const check = on(['CityConverted'], (state, _ctx, event) => {
  const founder = event.to ? state.religion.religions[event.to]?.founder : undefined;
  const city = state.cities[event.city];
  return founder !== undefined &&
    city &&
    city.owner !== founder &&
    Object.values(state.religion.religions).some(
      (religion) =>
        religion.holyCity === city.id &&
        religion.founder !== founder &&
        state.civs[religion.founder]?.kind === 'major',
    )
    ? earned(founder, city.id)
    : [];
});
