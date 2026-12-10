import { earned, on } from './check.ts';

export const check = on(['CityTransferred'], (_state, _ctx, event) => {
  return event.how === 'liberated' ? earned(event.from, event.city) : [];
});
