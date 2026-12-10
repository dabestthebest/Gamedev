import { earned, on } from './check.ts';

export const check = on(['NaturalWonderDiscovered'], (_state, _ctx, event) => {
  return earned(event.civ, event.wonder);
});
