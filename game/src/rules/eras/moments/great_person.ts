import { earned, on } from './check.ts';

export const check = on(['GreatPersonRecruited'], (_state, _ctx, event) => {
  return earned(event.civ);
});
