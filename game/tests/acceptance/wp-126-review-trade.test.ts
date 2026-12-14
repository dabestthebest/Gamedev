import { expect, test } from 'vitest';
import { makeState } from '#tests/support/makeState.ts';
import { majorObservation, observeEvents } from '#tools/sim/observations.ts';

test('WP-126c-AC1 TEST-470: a trade route is a completion for its owner', () => {
  const { state } = makeState(['g.']);
  const observers = [majorObservation(), majorObservation()];
  const fields = { turn: 6, seq: 0, seenBy: [0, 1] };
  observeEvents(observers, state, [
    { ...fields, type: 'TradeRouteStarted', owner: 1, route: 0, origin: 11, destination: 12 },
    { ...fields, type: 'CivTurnEnded', civ: 0 },
    { ...fields, type: 'CivTurnEnded', civ: 1 },
    { ...fields, type: 'RoundStarted' },
  ]);
  expect(observers.map(({ data }) => [data.cadenceTurns, data.emptyTurns])).toEqual([
    [1, 1],
    [1, 0],
  ]);
});
