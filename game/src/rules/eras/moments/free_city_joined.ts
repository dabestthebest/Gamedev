import { earned, on } from './check.ts';

export const check = on(['FreeCityJoined'], (_state, _ctx, event) => {
  return earned(event.to, event.city);
});
