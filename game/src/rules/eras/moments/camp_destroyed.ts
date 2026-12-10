import { earned, on } from './check.ts';

export const check = on(['CampDestroyed'], (_state, _ctx, event) => {
  return earned(event.by);
});
