import { eraIndex } from '../ages.ts';
import { earned, on } from './check.ts';

export const check = on(['WonderCompleted'], (state, ctx, event) => {
  return eraIndex(ctx.rules, String(ctx.rules.records[event.wonder]?.era)) >=
    eraIndex(ctx.rules, state.eras.world)
    ? earned(event.civ)
    : [];
});
