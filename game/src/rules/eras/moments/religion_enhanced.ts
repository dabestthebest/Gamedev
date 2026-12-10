import { earned, on } from './check.ts';

export const check = on(['ReligionEnhanced'], (_state, _ctx, event) => {
  return earned(event.civ);
});
