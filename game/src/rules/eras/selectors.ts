import type { GameState } from '#rules/_generated/registry.ts';
import type { CivId } from '#rules/state/ids.ts';

export function lifetimeEraScore(state: Readonly<GameState>, civ: CivId) {
  return state.history.moments.reduce(
    (points, moment) => points + (moment.civ === civ ? moment.score : 0),
    0,
  );
}
