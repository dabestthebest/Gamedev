import { earned, on } from './check.ts';

export const check = on(['SuzerainChanged'], (_state, _ctx, event) => {
  return earned(event.to, event.cityState);
});
