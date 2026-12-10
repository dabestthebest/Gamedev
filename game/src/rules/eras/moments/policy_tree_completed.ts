import { earned, on } from './check.ts';

export const check = on(['PolicyTreeCompleted'], (_state, _ctx, event) => {
  return earned(event.civ, event.tree);
});
