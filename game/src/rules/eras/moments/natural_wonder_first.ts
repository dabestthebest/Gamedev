import { earned, on } from './check.ts';

export const check = on(['NaturalWonderDiscovered'], (_state, _ctx, event) => {
  return event.first ? earned(event.civ, event.wonder) : [];
});
