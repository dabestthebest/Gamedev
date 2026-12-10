import { earned, on } from './check.ts';

export const check = on(['ReligionFounded'], (_state, _ctx, event) => {
  return earned(event.civ);
});
