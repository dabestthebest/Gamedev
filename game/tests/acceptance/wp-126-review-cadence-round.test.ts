import { expect, test } from 'vitest';
import { makeState } from '#tests/support/makeState.ts';
import { majorObservation, observeEvents } from '#tools/sim/observations.ts';

test('WP-126c-AC1 TEST-470: round research counts for a major who already ended its turn', () => {
  const { state } = makeState(['g.']);
  const observers = [majorObservation(), majorObservation()];
  const fields = { turn: 6, seq: 0, seenBy: [0, 1] };
  observeEvents(observers, state, [{ ...fields, type: 'CivTurnEnded', civ: 0 }]);
  observeEvents(observers, state, [{ ...fields, type: 'CivTurnEnded', civ: 1 }]);
  observeEvents(observers, state, [
    { ...fields, type: 'RoundStarted' },
    { ...fields, type: 'TechResearched', civ: 0, tech: 'tech.writing', cause: 'research' },
  ]);
  observeEvents(observers, state, [
    { ...fields, turn: 7, type: 'CivTurnEnded', civ: 0 },
    { ...fields, turn: 7, type: 'RoundStarted' },
  ]);
  expect(
    observers.map(({ data }) => [data.cadenceTurns, data.emptyTurns, data.emptyStreak]),
  ).toEqual([
    [2, 1, 1],
    [1, 1, 1],
  ]);
});
