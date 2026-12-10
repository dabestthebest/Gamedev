import { earned, on } from './check.ts';

export const check = on(['CityGrew'], (state, _ctx, event) => {
  return event.population >= 12 ? earned(state.cities[event.city]?.owner) : [];
});
