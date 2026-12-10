import { earned, on } from './check.ts';

export const check = on(['CivEraEntered'], (_state, _ctx, event) => {
  return earned(event.civ, event.era);
});
