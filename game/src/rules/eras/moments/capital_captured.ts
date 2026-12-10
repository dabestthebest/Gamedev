import { earned, on } from './check.ts';

export const check = on(['CityTransferred'], (state, _ctx, event) => {
  const founder = state.cities[event.city]?.founder;
  return event.how === 'captured' &&
    event.originalCapital &&
    founder !== undefined &&
    founder !== event.to &&
    state.civs[founder]?.kind === 'major'
    ? earned(event.to, event.city)
    : [];
});
