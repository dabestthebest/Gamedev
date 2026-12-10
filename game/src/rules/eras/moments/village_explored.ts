import { earned, on } from './check.ts';

export const check = on(['VillageRewardGranted'], (_state, _ctx, event) => {
  return earned(event.civ);
});
