import { livingMajors } from '../world.ts';
import { earned, on } from './check.ts';

export const check = on(['CivsMet', 'CivEliminated'], (state, _ctx, event) => {
  const majors = livingMajors(state);
  return (event.type === 'CivsMet' ? [event.a, event.b] : majors).flatMap((civ) =>
    majors.every(
      (other) =>
        civ === other ||
        state.diplomacy.pairs[`${Math.min(civ, other)}:${Math.max(civ, other)}`]?.met != null,
    )
      ? earned(civ)
      : [],
  );
});
