import { earned, on } from './check.ts';

export const check = on(['CivsMet'], (state, _ctx, event) => {
  return [event.a, event.b].every((civ) => state.civs[civ]?.kind === 'major')
    ? [...earned(event.a, event.b), ...earned(event.b, event.a)]
    : [];
});
