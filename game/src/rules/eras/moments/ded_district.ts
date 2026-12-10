import { earned, on } from './check.ts';

export const check = on(['DistrictCompleted'], (state, _ctx, event) => {
  return event.district !== 'dist.city_center' && event.district !== 'dist.aqueduct'
    ? earned(state.cities[event.city]?.owner)
    : [];
});
