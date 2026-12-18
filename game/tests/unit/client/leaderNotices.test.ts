import { expect, test } from 'vitest';
import { leaderNotices } from '#client/ui/leaderNotices.ts';
import type { GameEvent } from '#rules/api.ts';
import { addPair } from '#rules/diplomacy/contact.ts';
import { makeState } from '#tests/support/makeState.ts';
import { loadRuleset } from '#tools/validate-data.ts';

const rules = loadRuleset();

test('WP-153-AC5 CIV-980 CIV-990: authored messages require a visible event and AI major speaker', () => {
  const { state } = makeState(['g.g.g.g.'], {
    rules,
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { civType: 'civ.greece' },
      { kind: 'cityState', cityStateType: 'cs.geneva' },
    ],
  });
  state.civs[1]!.leader = 'ldr.trajan';
  state.civs[2]!.leader = 'ldr.pericles';
  const common = { seq: 1, turn: 1, seenBy: [0] };
  const messages = (...events: GameEvent[]) => leaderNotices(events, state, 0, rules);
  expect(messages({ ...common, type: 'CivsMet', a: 0, b: 1 })[0]).toMatchObject({
    text: 'Hail, stranger. I am Trajan, Emperor of Rome. All roads lead to Rome, and perhaps one day yours will too.',
    agenda: {
      name: 'Optimus Princeps',
      description: expect.stringContaining('as many cities as Rome'),
    },
  });
  expect(messages({ ...common, seenBy: [1], type: 'CivsMet', a: 0, b: 1 })).toEqual([]);
  expect(messages({ ...common, type: 'CivsMet', a: 0, b: 3 })).toEqual([]);
  expect(messages({ ...common, type: 'CivsMet', a: 1, b: 2 })).toEqual([]);
  addPair(state, '0:1').status = 'war';
  addPair(state, '0:1').met = 1;
  addPair(state, '0:2').status = 'war';
  addPair(state, '0:2').met = 1;
  const war = {
    ...common,
    type: 'WarDeclared',
    aggressor: 0,
    target: 3,
    joined: [2, 1],
    casusBelli: 'casus.surprise',
    reason: null,
  } as const;
  expect(messages({ ...war, joined: [...war.joined] }).map(({ speaker }) => speaker)).toEqual([
    1, 2,
  ]);
});
