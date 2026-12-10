import { earned, on } from './check.ts';

export const check = on(['CityGrew'], (state, _ctx, event) => {
  return event.population >= 8 ? earned(state.cities[event.city]?.owner) : [];
});
